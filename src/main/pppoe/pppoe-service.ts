import type {
  PppConnection,
  PppProfile,
  PppProfileInput,
  Subscriber,
  SubscriberCreateInput,
  SubscriberList,
  SubscriberTracking,
  SubscriberUpdateInput
} from '../../shared/api'
import { dueState } from '../../shared/due'
import { durationSeconds } from '../../shared/duration'
import { isIp } from '../../shared/network'
import { localIso, periodOf } from '../../shared/periods'
import type { AuditAction, AuditService } from '../audit/audit-service'
import type { CashService } from '../cash/cash-service'
import { AppError } from '../errors'
import type { Params, Row, RunOptions } from '../routeros/client'
import { routerError } from '../routeros/errors'
import { removeRow, type Run } from '../routeros/remove-row'
import type { SubscriberRepository, Tracked } from './subscriber-repository'

const SECRETS = '/ppp/secret'
const ACTIVE = '/ppp/active'
const PROFILES = '/ppp/profile'
const SERVERS = '/interface/pppoe-server/server'
const POOLS = '/ip/pool'
const LIST_TIMEOUT_MS = 20_000
const BUILTIN = new Set(['default', 'default-encryption'])

export interface PppoeServiceDeps {
  repo: SubscriberRepository
  cash: Pick<CashService, 'accepts'>
  routers: {
    list(): { id: number; name: string; currency: string }[]
    statuses(): { id: number; state: string }[]
    connection(id: number): { run: Run }
  }
  audit: AuditService
  now?: () => Date
}

interface Target {
  routerId: number
  id: string
  name: string
}

const isTrue = (value: string | undefined): boolean => value === 'true' || value === 'yes'
/** Un compte « any » sert aussi au PPPoE ; ceux des autres VPN ne sont pas des abonnés. */
const servesPppoe = (row: Row): boolean => ['pppoe', 'any', ''].includes(row['service'] ?? '')
const instant = (local: string): string => new Date(local).toISOString()

/** Comptes, connexions et profils PPPoE d'un routeur, avec le suivi gardé sur le PC. */
export class PppoeService {
  constructor(private readonly deps: PppoeServiceDeps) {}

  async subscribers(routerId: number): Promise<SubscriberList> {
    const { repo, cash } = this.deps
    const router = this.router(routerId)
    const now = localIso(this.now())
    const today = now.slice(0, 10)
    const month = periodOf('month', today, now)
    const live = this.deps.routers.statuses().some((s) => s.id === routerId && s.state === 'online')
    const rows = live ? await this.secrets(routerId) : []
    const connected = new Set(live ? (await this.sessions(routerId)).map((row) => row['name']) : [])
    const servers = live ? await this.print(routerId, SERVERS, '.id,disabled') : []

    const tracked = new Map(repo.list(routerId, router.name).map((t) => [t.name, t]))
    const subscribers: Subscriber[] = rows.map((row) => {
      const name = row['name'] ?? ''
      const suspended = isTrue(row['disabled'])
      const track = tracked.get(name)
      tracked.delete(name)
      if (track) repo.setState(track.id, suspended ? 'suspended' : 'active')
      return {
        id: row['.id'] ?? '',
        name,
        profile: row['profile'] ?? '',
        address: row['remote-address'] ?? '',
        connected: connected.has(name),
        state: suspended ? 'suspended' : track ? dueState(track.dueOn, today) : 'untracked',
        tracking: track ? toTracking(track) : null
      }
    })
    // Reste : suivis sans compte sur le routeur, ou tous s'il est hors ligne.
    for (const track of tracked.values()) {
      if (live) repo.setState(track.id, 'absent')
      const state = live || track.state === 'absent' ? 'absent' : track.state === 'suspended' ? 'suspended' : dueState(track.dueOn, today)
      subscribers.push({
        id: null, name: track.name, profile: null, address: '', connected: live ? false : null, state, tracking: toTracking(track)
      })
    }
    return {
      live,
      server: live ? servers.some((row) => !isTrue(row['disabled'])) : null,
      subscribers,
      received: repo.received(routerId, router.currency, instant(month.from), instant(month.to)),
      cashOpen: cash.accepts(routerId),
      today
    }
  }

  late(): { late: number; total: number } {
    return this.deps.repo.late(localIso(this.now()).slice(0, 10))
  }

  async create(input: SubscriberCreateInput): Promise<void> {
    const { routerId, name, password, profile, address, tracking } = input
    const same = await this.print(routerId, SECRETS, '.id', { query: [`?name=${name}`] })
    if (same.length > 0) throw new AppError('SUBSCRIBER_EXISTS')
    await this.run(routerId, `${SECRETS}/add`, {
      name, password, service: 'pppoe', profile, ...(address === '' ? {} : { 'remote-address': address })
    })
    this.track(routerId, name, tracking)
    this.record('subscriber.create', routerId, `${name}, ${profile}`)
  }

  async update(input: SubscriberUpdateInput): Promise<void> {
    const { routerId, id, name, password, profile, address, tracking } = input
    const row = await this.secret(input)
    const changes: Params = {
      ...(password === null ? {} : { password }),
      ...(profile === row['profile'] ? {} : { profile }),
      ...(address === '' || address === row['remote-address'] ? {} : { 'remote-address': address })
    }
    if (Object.keys(changes).length > 0) await this.run(routerId, `${SECRETS}/set`, { '.id': id, ...changes })
    if (address === '' && row['remote-address']) await this.unset(routerId, SECRETS, id, 'remote-address')
    this.track(routerId, name, tracking)
    // Les noms des champs, jamais leurs valeurs : le mot de passe en fait partie.
    const fields = [password === null ? '' : 'mot de passe', profile === row['profile'] ? '' : `profil ${profile}`]
    this.record('subscriber.update', routerId, [name, ...fields].filter(Boolean).join(', '))
  }

  async setEnabled({ enabled, ...target }: Target & { enabled: boolean }): Promise<void> {
    const { routerId, id, name } = target
    await this.secret(target)
    await this.run(routerId, `${SECRETS}/set`, { '.id': id, disabled: enabled ? 'no' : 'yes' })
    const track = this.deps.repo.find(routerId, name)
    if (track) this.deps.repo.setState(track.id, enabled ? 'active' : 'suspended')
    this.record(enabled ? 'subscriber.resume' : 'subscriber.suspend', routerId, name)
    if (!enabled) await this.cut(routerId, name)
  }

  async remove({ routerId, id, name }: { routerId: number; id: string | null; name: string }): Promise<void> {
    if (id !== null) {
      await this.secret({ routerId, id, name })
      await removeRow(this.runner(routerId), SECRETS, id)
    } else if ((await this.secrets(routerId)).some((row) => row['name'] === name)) {
      // Compte revenu depuis l'affichage.
      throw new AppError('ITEM_GONE')
    }
    this.track(routerId, name, null)
    this.record('subscriber.remove', routerId, name)
    if (id !== null) await this.cut(routerId, name)
  }

  async connections(routerId: number): Promise<PppConnection[]> {
    return (await this.sessions(routerId)).map((row) => ({
      id: row['.id'] ?? '',
      name: row['name'] ?? '',
      address: row['address'] ?? '',
      mac: row['caller-id'] ?? '',
      uptime: durationSeconds(row['uptime'] ?? '') ?? 0
    }))
  }

  async disconnect({ routerId, id, name }: Target): Promise<void> {
    const session = (await this.sessions(routerId)).find((row) => row['.id'] === id && row['name'] === name)
    if (!session) throw new AppError('ITEM_GONE')
    await removeRow(this.runner(routerId), ACTIVE, id)
    this.record('subscriber.disconnect', routerId, name)
  }

  async profiles(routerId: number): Promise<PppProfile[]> {
    const rows = await this.print(routerId, PROFILES, '.id,name,rate-limit,local-address,remote-address,default')
    return rows
      .map((row) => {
        const name = row['name'] ?? ''
        return {
          id: row['.id'] ?? '',
          name,
          rateLimit: row['rate-limit'] ?? '',
          localAddress: row['local-address'] ?? '',
          remoteAddress: row['remote-address'] ?? '',
          builtin: isTrue(row['default']) || BUILTIN.has(name)
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }))
  }

  async pools(routerId: number): Promise<string[]> {
    return (await this.print(routerId, POOLS, 'name')).map((row) => row['name'] ?? '').sort()
  }

  async saveProfile({ routerId, id, profile }: { routerId: number; id: string | null; profile: PppProfileInput }): Promise<void> {
    const profiles = await this.profiles(routerId)
    const current = profiles.find((p) => p.id === id)
    if (id !== null && !current) throw new AppError('ITEM_GONE')
    if (profiles.some((p) => p.id !== id && p.name === profile.name)) throw new AppError('PROFILE_EXISTS')
    const pools = await this.pools(routerId)
    for (const field of ['localAddress', 'remoteAddress'] as const) {
      const value = profile[field]
      if (value !== '' && !isIp(value) && !pools.includes(value)) throw new AppError('INVALID_INPUT', field)
    }
    const wanted = {
      name: profile.name,
      'rate-limit': profile.rateLimit,
      'local-address': profile.localAddress,
      'remote-address': profile.remoteAddress
    }
    if (!current) {
      const params = Object.fromEntries(Object.entries(wanted).filter(([, value]) => value !== ''))
      await this.run(routerId, `${PROFILES}/add`, { ...params, 'only-one': 'yes' })
      this.record('ppp-profile.create', routerId, profile.name)
      return
    }
    const before: typeof wanted = {
      name: current.name,
      'rate-limit': current.rateLimit,
      'local-address': current.localAddress,
      'remote-address': current.remoteAddress
    }
    // Seuls les champs changés : DNS, chiffrement et le reste du profil ne bougent pas.
    const changed = (Object.keys(wanted) as (keyof typeof wanted)[]).filter((key) => wanted[key] !== before[key])
    const cleared = changed.filter((key) => wanted[key] === '')
    const set = Object.fromEntries(changed.filter((key) => wanted[key] !== '').map((key) => [key, wanted[key]]))
    if (Object.keys(set).length > 0) await this.run(routerId, `${PROFILES}/set`, { '.id': current.id, ...set })
    for (const key of cleared) await this.unset(routerId, PROFILES, current.id, key)
    this.record('ppp-profile.update', routerId, profile.name)
  }

  async removeProfile({ routerId, id, name }: Target): Promise<void> {
    const profile = (await this.profiles(routerId)).find((p) => p.id === id && p.name === name)
    if (!profile) throw new AppError('ITEM_GONE')
    if (profile.builtin) throw new AppError('PPP_PROFILE_USED', 'RouterOS')
    const users = await this.print(routerId, SECRETS, '.id', { query: [`?profile=${name}`] })
    if (users.length > 0) throw new AppError('PPP_PROFILE_USED', `${users.length} compte(s)`)
    const servers = await this.print(routerId, SERVERS, '.id', { query: [`?default-profile=${name}`] })
    if (servers.length > 0) throw new AppError('PPP_PROFILE_USED', `${servers.length} serveur(s) PPPoE`)
    await removeRow(this.runner(routerId), PROFILES, id)
    this.record('ppp-profile.remove', routerId, name)
  }

  private secrets(routerId: number): Promise<Row[]> {
    return this.print(routerId, SECRETS, '.id,name,service,profile,remote-address,disabled').then((rows) =>
      rows.filter(servesPppoe)
    )
  }

  /** Compte visé, relu : son numéro peut avoir été repris par un autre depuis l'affichage. */
  private async secret({ routerId, id, name }: Target): Promise<Row> {
    const row = (await this.secrets(routerId)).find((r) => r['.id'] === id && r['name'] === name)
    if (!row) throw new AppError('ITEM_GONE')
    return row
  }

  private async sessions(routerId: number): Promise<Row[]> {
    const rows = await this.print(routerId, ACTIVE, '.id,name,service,address,caller-id,uptime')
    return rows.filter((row) => row['service'] === 'pppoe')
  }

  private async cut(routerId: number, name: string): Promise<void> {
    for (const row of await this.sessions(routerId)) {
      if (row['name'] === name) await removeRow(this.runner(routerId), ACTIVE, row['.id'] ?? '')
    }
  }

  /** `null` : fin du suivi. */
  private track(routerId: number, name: string, tracking: SubscriberTracking | null): void {
    const { repo } = this.deps
    const at = this.now().toISOString()
    if (tracking) {
      repo.track({ routerId, routerName: this.router(routerId).name, name, ...tracking }, at)
      return
    }
    const known = repo.find(routerId, name)
    if (known) repo.remove(known.id, at)
  }

  /** Une adresse ne se vide pas avec `set` : RouterOS refuse une valeur vide. */
  private async unset(routerId: number, table: string, id: string, field: string): Promise<void> {
    await this.run(routerId, `${table}/unset`, { numbers: id, 'value-name': field })
  }

  private router(routerId: number): { name: string; currency: string } {
    const router = this.deps.routers.list().find((r) => r.id === routerId)
    if (!router) throw new AppError('NOT_FOUND')
    return router
  }

  private record(action: AuditAction, routerId: number, target: string): void {
    this.deps.audit.record(action, `${target} (${this.router(routerId).name})`)
  }

  private print(routerId: number, table: string, fields: string, opts: RunOptions = {}): Promise<Row[]> {
    return this.run(routerId, `${table}/print`, { '.proplist': fields }, { timeoutMs: LIST_TIMEOUT_MS, ...opts })
  }

  private runner(routerId: number): Run {
    return (command, params, opts) => this.run(routerId, command, params, opts)
  }

  private async run(routerId: number, command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(routerId).run(command, params, opts)
    } catch (err) {
      throw routerError(err)
    }
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date()
  }
}

function toTracking({ id, phone, monthly, dueOn, dueDay }: Tracked): Subscriber['tracking'] {
  return { id, phone, monthly, dueOn, dueDay }
}
