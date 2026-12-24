import type { ActiveClient, DisabledTicket, HotspotHost, TicketAction } from '../../shared/api'
import { durationSeconds } from '../../shared/duration'
import { parseRouterDate } from '../../shared/router-time'
import type { AuditAction, AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { Params, Row, RunOptions } from '../routeros/client'
import { routerError } from '../routeros/errors'

const USERS = '/ip/hotspot/user'
const ACTIVE = '/ip/hotspot/active'
const COOKIES = '/ip/hotspot/cookie'
const HOSTS = '/ip/hotspot/host'
/** Un ticket déjà lu n'est relu qu'après ce délai : un routeur peut en contenir des milliers. */
const TICKET_TTL_MS = 60_000
const NAMES_PER_QUERY = 50
const LIST_TIMEOUT_MS = 20_000

export interface ActiveServiceDeps {
  routers: {
    list(): { id: number; name: string }[]
    connection(id: number): { run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]> }
  }
  /** Lot d'un ticket généré sur ce PC. */
  batches: { batchOf(routerId: number, code: string): { comment: string; timeLimit: string } | undefined }
  audit: AuditService
  now?: () => number
}

interface Ticket {
  /** `null` : client en ligne sans ticket (essai gratuit, MAC autorisée). */
  profile: string | null
  /** Heure du routeur. */
  expiresAt: number | null
  sessionId: string
  readAt: number
}

const AUDIT: Record<TicketAction, AuditAction> = {
  disable: 'ticket.disable',
  enable: 'ticket.enable',
  reset: 'ticket.reset'
}

const isTrue = (value: string | undefined): boolean => value === 'true' || value === 'yes'

/** Requête RouterOS « l'un ou l'autre ». */
function anyOf(words: readonly string[]): string[] {
  return words.flatMap((word, i) => (i === 0 ? [word] : [word, '?#|']))
}

function secondsUntil(at: number | null, clock: number | null): number | null {
  return at === null || clock === null ? null : Math.max(0, Math.round((at - clock) / 1000))
}

function shortest(...values: (number | null)[]): number | null {
  const known = values.filter((v) => v !== null)
  return known.length === 0 ? null : Math.min(...known)
}

/** Clients en ligne, tickets désactivés et appareils d'un routeur, avec les actions sur chacun. */
export class ActiveService {
  /** Tickets des clients en ligne, par routeur puis par nom. */
  private readonly seen = new Map<number, Map<string, Ticket>>()

  constructor(private readonly deps: ActiveServiceDeps) {}

  async list(routerId: number): Promise<ActiveClient[]> {
    const rows = await this.run(
      routerId,
      `${ACTIVE}/print`,
      { '.proplist': '.id,user,address,mac-address,uptime,bytes-in,bytes-out,session-time-left' },
      { timeoutMs: LIST_TIMEOUT_MS }
    )
    if (rows.length === 0) {
      this.seen.delete(routerId)
      return []
    }
    const tickets = await this.tickets(routerId, rows)
    const clock = await this.clock(routerId)
    return rows.map((row) => {
      const user = row['user'] ?? ''
      const ticket = tickets.get(user)
      const left = row['session-time-left']
      return {
        id: row['.id'] ?? '',
        user,
        profile: ticket?.profile ?? null,
        address: row['address'] ?? '',
        mac: row['mac-address'] ?? '',
        uptime: durationSeconds(row['uptime'] ?? '') ?? 0,
        // Vu du routeur, « in » est ce que le client envoie.
        sent: Number(row['bytes-in'] ?? 0),
        received: Number(row['bytes-out'] ?? 0),
        timeLeft: shortest(left === undefined ? null : (durationSeconds(left) ?? 0), secondsUntil(ticket?.expiresAt ?? null, clock))
      }
    })
  }

  async disabled(routerId: number): Promise<DisabledTicket[]> {
    const rows = await this.run(
      routerId,
      `${USERS}/print`,
      { '.proplist': 'name,profile,comment' },
      { query: anyOf(['?disabled=yes', '?disabled=true']), timeoutMs: LIST_TIMEOUT_MS }
    )
    const clock = rows.length === 0 ? null : await this.clock(routerId)
    return rows.map((row) => ({
      user: row['name'] ?? '',
      profile: row['profile'] ?? '',
      timeLeft: secondsUntil(parseRouterDate(row['comment'] ?? ''), clock)
    }))
  }

  async hosts(routerId: number): Promise<HotspotHost[]> {
    const rows = await this.run(
      routerId,
      `${HOSTS}/print`,
      { '.proplist': '.id,mac-address,address,to-address,authorized,bypassed' },
      { timeoutMs: LIST_TIMEOUT_MS }
    )
    return rows.map((row) => ({
      id: row['.id'] ?? '',
      mac: row['mac-address'] ?? '',
      address: row['to-address'] || (row['address'] ?? ''),
      state: isTrue(row['authorized']) ? 'connected' : isTrue(row['bypassed']) ? 'bypassed' : 'waiting'
    }))
  }

  /** Coupe une session ; les autres appareils du même code restent en ligne. */
  async disconnect(input: { routerId: number; id: string; user: string }): Promise<void> {
    const sessions = await this.sessions(input.routerId, input.user)
    const session = sessions.find((row) => row['.id'] === input.id)
    // Le client est parti depuis l'affichage : son identifiant peut déjà désigner quelqu'un d'autre.
    if (!session) throw new AppError('CLIENT_GONE')
    await this.cut(input.routerId, input.user, [session])
    this.record('client.disconnect', input.routerId, input.user)
  }

  async ticket(input: { routerId: number; user: string; action: TicketAction }): Promise<void> {
    const { routerId, user, action } = input
    const [row] = await this.run(
      routerId,
      `${USERS}/print`,
      { '.proplist': '.id,name,limit-uptime' },
      { query: [`?name=${user}`], timeoutMs: LIST_TIMEOUT_MS }
    )
    const id = row?.['.id']
    if (!row || !id) throw new AppError('CLIENT_GONE')

    if (action === 'enable') await this.run(routerId, `${USERS}/set`, { '.id': id, disabled: 'no' })
    else if (action === 'disable') {
      await this.run(routerId, `${USERS}/set`, { '.id': id, disabled: 'yes' })
      await this.cut(routerId, user, await this.sessions(routerId, user))
    } else await this.reset(routerId, user, id, row['limit-uptime'] ?? '')
    this.seen.get(routerId)?.delete(user)
    this.record(AUDIT[action], routerId, user)
  }

  async removeHost(input: { routerId: number; id: string; mac: string }): Promise<void> {
    const hosts = await this.run(
      input.routerId,
      `${HOSTS}/print`,
      { '.proplist': '.id,mac-address' },
      { query: [`?mac-address=${input.mac}`] }
    )
    if (!hosts.some((row) => row['.id'] === input.id)) throw new AppError('CLIENT_GONE')
    await this.remove(input.routerId, HOSTS, input.id)
    this.record('host.remove', input.routerId, input.mac)
  }

  /**
   * Ticket remis à neuf. Il est bloqué pendant l'opération : un client qui revient trop tôt fixerait une nouvelle
   * expiration, aussitôt effacée. Coupée au milieu, l'opération laisse un ticket désactivé, donc visible.
   */
  private async reset(routerId: number, user: string, id: string, limit: string): Promise<void> {
    const batch = this.deps.batches.batchOf(routerId, user)
    const params: Params = { '.id': id, disabled: 'yes', comment: batch?.comment ?? '' }
    // Une seconde : limite posée par l'expiration des profils « bloquer », pas celle du ticket.
    if (durationSeconds(limit) === 1) params['limit-uptime'] = batch?.timeLimit || '0s'
    await this.run(routerId, `${USERS}/set`, params)
    await this.cut(routerId, user, await this.sessions(routerId, user))
    // Après la coupure : la fin de session ajoute sa durée aux compteurs.
    await this.run(routerId, `${USERS}/reset-counters`, { '.id': id })
    await this.run(routerId, `${USERS}/set`, { '.id': id, disabled: 'no' })
  }

  private sessions(routerId: number, user: string): Promise<Row[]> {
    return this.run(routerId, `${ACTIVE}/print`, { '.proplist': '.id,mac-address' }, { query: [`?user=${user}`] })
  }

  /** Cookie d'abord : sinon l'appareil se reconnecte seul, sans retaper le code. */
  private async cut(routerId: number, user: string, sessions: readonly Row[]): Promise<void> {
    if (sessions.length === 0) return
    const macs = new Set(sessions.map((row) => row['mac-address']))
    const cookies = await this.run(
      routerId,
      `${COOKIES}/print`,
      { '.proplist': '.id,mac-address' },
      { query: [`?user=${user}`] }
    )
    for (const row of cookies) if (macs.has(row['mac-address'])) await this.remove(routerId, COOKIES, row['.id'] ?? '')
    for (const row of sessions) await this.remove(routerId, ACTIVE, row['.id'] ?? '')
  }

  /** Déjà parti de lui-même : le but est atteint. */
  private async remove(routerId: number, table: string, id: string): Promise<void> {
    try {
      await this.run(routerId, `${table}/remove`, { '.id': id })
    } catch (err) {
      const gone = err instanceof AppError && err.code === 'ROUTER_TRAP' && /no such item/i.test(err.detail ?? '')
      if (!gone) throw err
    }
  }

  /** Profil et expiration des clients en ligne : seuls les tickets inconnus ou trop anciens sont demandés. */
  private async tickets(routerId: number, rows: readonly Row[]): Promise<Map<string, Ticket>> {
    const now = this.now()
    const known = this.seen.get(routerId)
    const current = new Map<string, Ticket>()
    const wanted = new Map<string, string>()
    for (const row of rows) {
      const user = row['user'] ?? ''
      const sessionId = row['.id'] ?? ''
      const ticket = known?.get(user)
      // Le script de première connexion écrit l'expiration juste après l'ouverture de la session.
      const starting = ticket?.expiresAt === null && (durationSeconds(row['uptime'] ?? '') ?? 0) < 60
      const fresh = ticket?.sessionId === sessionId && now - ticket.readAt < TICKET_TTL_MS && !starting
      if (ticket && fresh) current.set(user, ticket)
      else wanted.set(user, sessionId)
    }
    const names = [...wanted.keys()].filter((name) => !current.has(name))
    for (let i = 0; i < names.length; i += NAMES_PER_QUERY) {
      const part = names.slice(i, i + NAMES_PER_QUERY)
      const users = await this.run(
        routerId,
        `${USERS}/print`,
        { '.proplist': 'name,profile,comment' },
        { query: anyOf(part.map((name) => `?name=${name}`)), timeoutMs: LIST_TIMEOUT_MS }
      )
      const found = new Map(users.map((row) => [row['name'], row]))
      for (const name of part) {
        const row = found.get(name)
        current.set(name, {
          profile: row ? (row['profile'] ?? '') : null,
          expiresAt: parseRouterDate(row?.['comment'] ?? ''),
          sessionId: wanted.get(name) ?? '',
          readAt: now
        })
      }
    }
    this.seen.set(routerId, current)
    return current
  }

  /** Horloge du routeur ; `null` si elle est perdue (1970 après une coupure) : aucun temps restant faux. */
  private async clock(routerId: number): Promise<number | null> {
    const [row] = await this.run(routerId, '/system/clock/print', { '.proplist': 'date,time' })
    const at = parseRouterDate(`${row?.['date'] ?? ''} ${row?.['time'] ?? ''}`)
    return at !== null && at >= Date.UTC(2024, 0, 1) ? at : null
  }

  private record(action: AuditAction, routerId: number, target: string): void {
    const router = this.deps.routers.list().find((r) => r.id === routerId)
    this.deps.audit.record(action, `${target} (${router?.name ?? routerId})`)
  }

  private async run(routerId: number, command: string, params: Params, opts: RunOptions = {}): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(routerId).run(command, params, opts)
    } catch (err) {
      throw routerError(err)
    }
  }

  private now(): number {
    return this.deps.now?.() ?? Date.now()
  }
}
