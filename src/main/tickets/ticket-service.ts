import { randomInt } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { BatchActivity, BatchError, BatchView, ProfileView, TicketBatchInput, TicketMode, TicketView } from '../../shared/api'
import type { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { Logger } from '../logger'
import type { Params, Row, RunOptions } from '../routeros/client'
import { routerError } from '../routeros/errors'
import { randomCode } from './codes'
import type { BatchRow, Code, TicketChange, TicketRepository } from './ticket-repository'

const USERS = '/ip/hotspot/user'
/** Écritures groupées : une transaction par ticket userait le disque du PC de caisse. */
const SAVE_EVERY = 20
const MAX_REFUSALS = 10
/** Lire tous les tickets d'un routeur chargé peut dépasser les 5 s habituelles. */
const LIST_TIMEOUT_MS = 20_000

export interface TicketServiceDeps {
  repo: TicketRepository
  routers: {
    list(): { id: number; name: string; currency: string }[]
    connection(id: number): { run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]> }
  }
  profiles: { list(routerId: number): Promise<ProfileView[]> }
  audit: AuditService
  logger: Logger
  now?: () => Date
}

export interface Printable {
  batch: BatchRow
  tickets: { number: number; code: string; password: string }[]
  /** Tickets retirés : déjà utilisés ou disparus du routeur. */
  used: number
  /** `false` : routeur injoignable, rien n'a pu être retiré. */
  checked: boolean
}

interface Run {
  batchId: number
  activity: BatchActivity
  stopping: boolean
  done: Promise<void>
}

const two = (n: number): string => String(n).padStart(2, '0')

function toError(err: unknown): BatchError {
  if (!(err instanceof AppError)) return { code: 'INTERNAL' }
  return err.detail === undefined ? { code: err.code } : { code: err.code, detail: err.detail }
}

/**
 * Lots de tickets : enregistrés sur le PC, puis envoyés au routeur en arrière-plan, un ticket à la fois pour laisser
 * passer les autres commandes. Émet `'progress'` à chaque avancée.
 */
export class TicketService extends EventEmitter<{ progress: [BatchView] }> {
  /** Un seul travail à la fois par routeur. */
  private readonly runs = new Map<number, Run>()
  private readonly lastErrors = new Map<number, BatchError>()
  private closed = false

  constructor(private readonly deps: TicketServiceDeps) {
    super()
  }

  batches(routerId: number): BatchView[] {
    return this.deps.repo.list(routerId).map((row) => this.toView(row))
  }

  tickets(batchId: number): TicketView[] {
    this.batch(batchId)
    return this.deps.repo.tickets(batchId)
  }

  /** Enregistre le lot et lance l'envoi, sans l'attendre. */
  async create(input: TicketBatchInput): Promise<BatchView> {
    const { repo, routers, profiles, audit } = this.deps
    this.assertFree(input.routerId)
    const router = routers.list().find((r) => r.id === input.routerId)
    if (!router) throw new AppError('NOT_FOUND')
    const profile = (await profiles.list(input.routerId)).find((p) => p.name === input.profile)
    if (!profile) throw new AppError('NOT_FOUND')
    if (profile.price === null) throw new AppError('PROFILE_NO_PRICE')
    if (profile.expire !== 'none' && !profile.monitored) throw new AppError('PROFILE_INACTIVE')
    // Un autre envoi a pu commencer pendant la lecture du profil.
    this.assertFree(input.routerId)

    const now = this.now()
    const id = repo.insertBatch(
      {
        routerId: router.id,
        routerName: router.name,
        profile: profile.name,
        price: profile.price,
        currency: router.currency,
        validity: profile.validity,
        mode: input.mode,
        prefix: input.prefix,
        kind: input.kind,
        length: input.length,
        note: input.note,
        comment: this.newComment(router.id, input.mode, input.note, now),
        timeLimit: input.timeLimit,
        dataLimit: input.dataLimit,
        createdAt: now.toISOString()
      },
      this.newCodes(input)
    )
    audit.record('tickets.create', `${input.quantity} × ${profile.name} (${router.name})`)
    this.start(router.id, id, 'sending', (run) => this.send(run, router.id, false))
    return this.view(id)
  }

  /** Reprend un lot incomplet, sans attendre la fin de l'envoi. */
  resume(batchId: number): BatchView {
    const batch = this.batch(batchId)
    if (batch.routerId === null || batch.cancelledAt !== null) throw new AppError('NOT_FOUND')
    const { routerId } = batch
    this.assertFree(routerId)
    this.start(routerId, batchId, 'sending', (run) => this.send(run, routerId, true))
    return this.view(batchId)
  }

  /** Arrête l'envoi, retire du routeur les tickets jamais utilisés, garde le lot dans l'historique. */
  async cancel(batchId: number): Promise<BatchView> {
    const { routerId, cancelledAt } = this.batch(batchId)
    if (routerId === null || cancelledAt !== null) throw new AppError('NOT_FOUND')
    const current = this.runs.get(routerId)
    if (current?.batchId === batchId && current.activity === 'sending') {
      current.stopping = true
      await current.done
    }
    this.assertFree(routerId)
    let failure: unknown
    await this.start(routerId, batchId, 'cancelling', async (run) => {
      try {
        await this.removeUnused(run, routerId)
      } catch (err) {
        failure = err
        throw err
      }
    })
    if (failure) throw failure
    return this.view(batchId)
  }

  /** Tickets à imprimer : confirmés par le routeur et, s'il répond, encore neufs. */
  async printable(batchId: number): Promise<Printable> {
    const batch = this.batch(batchId)
    const { routerId } = batch
    if (routerId === null || batch.cancelledAt !== null) throw new AppError('PRINT_NOTHING')
    if (this.runs.get(routerId)?.batchId === batchId) throw new AppError('BATCH_RUNNING')
    const created = this.deps.repo
      .tickets(batchId)
      .map((ticket, i) => ({ ...ticket, number: i + 1 }))
      .filter((ticket) => ticket.state === 'created')
      .map(({ number, code, password }) => ({ number, code, password }))
    let tickets = created
    let checked = true
    try {
      const free = new Set((await this.unused(routerId, batch.comment)).map((user) => user['name']))
      tickets = created.filter((ticket) => free.has(ticket.code))
    } catch (err) {
      if (!(err instanceof AppError)) throw err
      checked = false
    }
    if (tickets.length === 0) throw new AppError('PRINT_NOTHING')
    return { batch, tickets, used: created.length - tickets.length, checked }
  }

  markPrinted(batchId: number): void {
    const batch = this.batch(batchId)
    this.deps.repo.markPrinted(batchId, this.now().toISOString())
    this.deps.audit.record('tickets.print', `${batch.quantity} × ${batch.profile} (${batch.routerName})`)
    this.progress(batchId)
  }

  /** Fin des travaux en cours (tests). */
  async idle(): Promise<void> {
    await Promise.all([...this.runs.values()].map((run) => run.done))
  }

  /** Fermeture du logiciel : s'arrête après le ticket en cours ; le lot se reprend ensuite. */
  async stop(): Promise<void> {
    this.closed = true
    for (const run of this.runs.values()) run.stopping = true
    await this.idle()
  }

  private start(routerId: number, batchId: number, activity: BatchActivity, job: (run: Run) => Promise<void>): Promise<void> {
    const run: Run = { batchId, activity, stopping: false, done: Promise.resolve() }
    this.runs.set(routerId, run)
    this.lastErrors.delete(batchId)
    run.done = job(run)
      .catch((err: unknown) => {
        this.lastErrors.set(batchId, toError(err))
        if (err instanceof AppError) this.deps.logger.warn('Lot de tickets interrompu', { lot: batchId, code: err.code })
        else this.deps.logger.error('Lot de tickets interrompu', err)
      })
      .then(() => {
        this.runs.delete(routerId)
        this.progress(batchId)
      })
    this.progress(batchId)
    return run.done
  }

  private async send(run: Run, routerId: number, resuming: boolean): Promise<void> {
    const { repo } = this.deps
    const batch = this.batch(run.batchId)
    let waiting = repo.tickets(batch.id).filter((t) => t.state === 'pending' || t.state === 'failed')
    if (resuming && waiting.length > 0) {
      // Une réponse perdue ne veut pas dire un ticket perdu : demander au routeur ce qu'il a déjà.
      const known = new Set((await this.onRouter(routerId, batch.comment, 'name')).map((row) => row['name']))
      repo.saveStates(waiting.filter((t) => known.has(t.code)).map((t) => ({ id: t.id, state: 'created' })))
      waiting = waiting.filter((t) => !known.has(t.code))
      this.progress(batch.id)
    }

    let changes: TicketChange[] = []
    const save = (): void => {
      if (changes.length === 0) return
      repo.saveStates(changes)
      changes = []
      this.progress(batch.id)
    }
    let refusals = 0
    try {
      for (const ticket of waiting) {
        if (run.stopping) return
        try {
          await this.add(routerId, batch, ticket)
          changes.push({ id: ticket.id, state: 'created' })
          refusals = 0
        } catch (err) {
          if (!(err instanceof AppError) || err.code !== 'ROUTER_TRAP') throw err
          changes.push({ id: ticket.id, state: 'failed', error: err.detail ?? '' })
          refusals += 1
          if (refusals >= MAX_REFUSALS) throw err
        }
        if (changes.length >= SAVE_EVERY) save()
      }
    } finally {
      save()
    }
  }

  /** Crée un ticket ; un code déjà pris sur le routeur est remplacé. */
  private async add(routerId: number, batch: BatchRow, ticket: TicketView): Promise<void> {
    let { code, password } = ticket
    for (let attempt = 1; ; attempt += 1) {
      try {
        await this.run(routerId, `${USERS}/add`, {
          name: code,
          password,
          profile: batch.profile,
          comment: batch.comment,
          ...(batch.timeLimit === '' ? {} : { 'limit-uptime': batch.timeLimit }),
          ...(batch.dataLimit === null ? {} : { 'limit-bytes-total': batch.dataLimit })
        })
        return
      } catch (err) {
        const taken = err instanceof AppError && err.code === 'ROUTER_TRAP' && /already (have|exists)/i.test(err.detail ?? '')
        if (!taken || attempt >= 5) throw err
        const next = this.newCode(routerId, batch)
        // Enregistré avant l'envoi : le routeur ne doit jamais porter un code inconnu du PC.
        this.deps.repo.replaceCode(ticket.id, next)
        code = next.code
        password = next.password
      }
    }
  }

  private async removeUnused(run: Run, routerId: number): Promise<void> {
    const { repo, audit } = this.deps
    const batch = this.batch(run.batchId)
    const byCode = new Map(repo.tickets(batch.id).map((t) => [t.code, t]))
    const users = await this.unused(routerId, batch.comment)
    let removed = 0
    let changes: TicketChange[] = []
    try {
      for (const user of users) {
        if (run.stopping) throw new AppError('ROUTER_OFFLINE')
        const ticket = byCode.get(user['name'] ?? '')
        if (!ticket) continue
        await this.run(routerId, `${USERS}/remove`, { '.id': user['.id'] ?? '' })
        changes.push({ id: ticket.id, state: 'cancelled' })
        removed += 1
        if (changes.length >= SAVE_EVERY) {
          repo.saveStates(changes)
          changes = []
          this.progress(batch.id)
        }
      }
    } finally {
      repo.saveStates(changes)
    }
    repo.markCancelled(batch.id, this.now().toISOString())
    audit.record('tickets.cancel', `${removed} × ${batch.profile} (${batch.routerName})`)
  }

  /** Tickets du lot encore neufs sur le routeur : commentaire du lot intact, durée nulle, pas connectés. */
  private async unused(routerId: number, comment: string): Promise<Row[]> {
    const users = await this.onRouter(routerId, comment, '.id,name,uptime')
    const active = await this.run(routerId, '/ip/hotspot/active/print', { '.proplist': 'user' })
    const connected = new Set(active.map((row) => row['user']))
    return users.filter((u) => ['', '0s', '00:00:00'].includes(u['uptime'] ?? '') && !connected.has(u['name']))
  }

  private onRouter(routerId: number, comment: string, fields: string): Promise<Row[]> {
    return this.run(routerId, `${USERS}/print`, { '.proplist': fields }, { query: [`?comment=${comment}`], timeoutMs: LIST_TIMEOUT_MS })
  }

  private async run(routerId: number, command: string, params: Params, opts: RunOptions = {}): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(routerId).run(command, params, opts)
    } catch (err) {
      throw routerError(err)
    }
  }

  /** Code jamais donné par ce PC pour ce routeur. */
  private newCode(routerId: number, shape: Pick<TicketBatchInput, 'prefix' | 'kind' | 'length' | 'mode'>): Code {
    let code: string
    do code = shape.prefix + randomCode(shape.kind, shape.length)
    while (this.deps.repo.codeExists(routerId, code))
    return { code, password: shape.mode === 'code' ? code : randomCode(shape.kind, shape.length) }
  }

  private newCodes(input: TicketBatchInput): Code[] {
    const codes = new Map<string, Code>()
    while (codes.size < input.quantity) {
      const next = this.newCode(input.routerId, input)
      codes.set(next.code, next)
    }
    return [...codes.values()]
  }

  /** `vc-123-12.24.26-texte` : les trois chiffres et la date permettent à Mikhmon de retrouver le lot. */
  private newComment(routerId: number, mode: TicketMode, note: string, now: Date): string {
    const day = `${two(now.getMonth() + 1)}.${two(now.getDate())}.${two(now.getFullYear() % 100)}`
    for (let i = 0; i < 5000; i += 1) {
      const comment = `${mode === 'code' ? 'vc' : 'up'}-${randomInt(100, 1000)}-${day}-${note}`
      if (!this.deps.repo.commentExists(routerId, comment)) return comment
    }
    throw new AppError('INTERNAL', 'numéros de lot du jour épuisés')
  }

  private assertFree(routerId: number): void {
    if (this.closed) throw new AppError('ROUTER_OFFLINE')
    if (this.runs.has(routerId)) throw new AppError('BATCH_RUNNING')
  }

  private batch(id: number): BatchRow {
    const row = this.deps.repo.get(id)
    if (!row) throw new AppError('NOT_FOUND')
    return row
  }

  private view(id: number): BatchView {
    return this.toView(this.batch(id))
  }

  private toView(row: BatchRow): BatchView {
    const run = [...this.runs.values()].find((r) => r.batchId === row.id)
    return { ...row, activity: run?.activity ?? null, lastError: this.lastErrors.get(row.id) ?? null }
  }

  private progress(batchId: number): void {
    this.emit('progress', this.view(batchId))
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date()
  }
}
