import { EventEmitter } from 'node:events'
import type { RouterStatus } from '../../shared/api'
import { localIso } from '../../shared/periods'
import { parseRouterDate } from '../../shared/router-time'
import { AppError } from '../errors'
import type { Logger } from '../logger'
import type { Params, Row, RunOptions } from '../routeros/client'
import { routerError } from '../routeros/errors'
import { anyOf } from '../routeros/query'
import { readSales, type SaleRecord } from './sale-record'
import type { PricedSale, SalesRepository } from './sales-repository'

const SCRIPTS = '/system/script/print'
const RECENT_MS = 60_000
const FULL_MS = 60 * 60_000
/** Un an de ventes peut tenir dans la mémoire du routeur. */
const FULL_TIMEOUT_MS = 60_000
const DAY_MS = 86_400_000
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export interface SalesSyncDeps {
  repo: SalesRepository
  routers: {
    list(): { id: number; name: string; currency: string }[]
    statuses(): RouterStatus[]
    connection(id: number): { run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]> }
    on(event: 'status', listener: (status: RouterStatus) => void): unknown
  }
  /** Lot du ticket vendu, s'il vient de ce PC. */
  batches: {
    batchOf(routerId: number, code: string, note?: string): { price: number; currency: string } | undefined
  }
  logger: Logger
  now?: () => Date
}

interface Watch {
  timer: ReturnType<typeof setInterval>
  fullAt: number
  running: Promise<void> | null
}

/** Jour d'une vente, tel que RouterOS 6 et 7 l'écrivent dans `source`. */
function sourcesOf(ms: number): string[] {
  const iso = new Date(ms).toISOString()
  const [year = '', month = '', day = ''] = iso.slice(0, 10).split('-')
  return [`?source=${MONTHS[Number(month) - 1]}/${day}/${year}`, `?source=${year}-${month}-${day}`]
}

/**
 * Copie les ventes des routeurs en ligne dans la base du PC, sans rien effacer sur eux : tout à la connexion puis
 * chaque heure, le jour et la veille chaque minute. Émet `'changed'` quand de nouvelles ventes sont entrées.
 */
export class SalesSync extends EventEmitter<{ changed: [] }> {
  private readonly watches = new Map<number, Watch>()
  private readonly reads = new Map<number, string>()
  private closed = false

  constructor(private readonly deps: SalesSyncDeps) {
    super()
  }

  start(): void {
    this.deps.routers.on('status', (status) => this.follow(status))
    for (const status of this.deps.routers.statuses()) this.follow(status)
  }

  /** Fermeture : aucune écriture après la fin de cette promesse. */
  async stop(): Promise<void> {
    this.closed = true
    const running = [...this.watches.values()].map((w) => w.running)
    for (const id of [...this.watches.keys()]) this.unwatch(id)
    await Promise.all(running)
  }

  /** Dernière lecture réussie (ISO). */
  lastReadAt(routerId: number): string | null {
    return this.reads.get(routerId) ?? null
  }

  /** Relit tout de suite les routeurs en ligne ; se termine avec la dernière lecture, réussie ou non. */
  async refresh(): Promise<void> {
    for (const id of [...this.watches.keys()]) this.tick(id)
    await Promise.all([...this.watches.values()].map((w) => w.running))
  }

  private follow(status: RouterStatus): void {
    if (this.closed) return
    if (status.state !== 'online') return this.unwatch(status.id)
    if (this.watches.has(status.id)) return
    const timer = setInterval(() => this.tick(status.id), RECENT_MS)
    this.watches.set(status.id, { timer, fullAt: Number.NEGATIVE_INFINITY, running: null })
    this.tick(status.id)
  }

  private unwatch(id: number): void {
    const watch = this.watches.get(id)
    if (!watch) return
    clearInterval(watch.timer)
    this.watches.delete(id)
  }

  private tick(id: number): void {
    const watch = this.watches.get(id)
    if (!watch || watch.running) return
    // Routeur supprimé de Tapakila : aucun événement ne l'annonce.
    if (!this.deps.routers.list().some((r) => r.id === id)) return this.unwatch(id)
    const at = this.now().getTime()
    const full = at - watch.fullAt >= FULL_MS
    watch.running = this.read(id, full)
      .then((complete) => {
        if (complete) watch.fullAt = at
      })
      .catch((err: unknown) => {
        if (err instanceof AppError) this.deps.logger.warn('Lecture des ventes', { routeur: id, code: err.code })
        else this.deps.logger.error('Lecture des ventes', err)
      })
      .finally(() => {
        watch.running = null
      })
  }

  /** Renvoie `true` si toutes les ventes du routeur ont été lues. */
  private async read(id: number, full: boolean): Promise<boolean> {
    const days = full ? null : await this.recentDays(id)
    const rows = await this.run(
      id,
      SCRIPTS,
      { '.proplist': days ? 'name,comment,source' : 'name,comment' },
      days
        ? { query: ['?comment=mikhmon', ...anyOf(days)] }
        : { query: ['?comment=mikhmon'], timeoutMs: FULL_TIMEOUT_MS }
    )
    const router = this.deps.routers.list().find((r) => r.id === id)
    if (this.closed || !router) return false
    const now = this.now()
    const { sales, ignored } = readSales(rows.map((row) => row['name'] ?? ''), localIso(now))
    if (ignored > 0) this.deps.logger.warn('Ventes illisibles ignorées', { routeur: id, nombre: ignored })
    const added = this.deps.repo.add(router, sales, now.toISOString(), (sale) => this.price(router, sale))
    this.reads.set(id, now.toISOString())
    if (added > 0) this.emit('changed')
    return days === null
  }

  /** Aujourd'hui et hier à l'heure du routeur ; `null` si son horloge est perdue : tout relire. */
  private async recentDays(id: number): Promise<string[] | null> {
    const [clock] = await this.run(id, '/system/clock/print', { '.proplist': 'date,time' })
    const at = parseRouterDate(`${clock?.['date'] ?? ''} ${clock?.['time'] ?? ''}`)
    if (at === null || at < Date.UTC(2015, 0, 1)) return null
    // La veille aussi : une vente de 23 h 59 est lue après minuit.
    return [...sourcesOf(at), ...sourcesOf(at - DAY_MS)]
  }

  /** Prix imprimé sur le ticket quand son lot est connu : le profil a pu changer de prix depuis. */
  private price(router: { id: number; currency: string }, sale: SaleRecord): PricedSale {
    const batch = this.deps.batches.batchOf(router.id, sale.code, sale.note)
    return { ...sale, price: batch?.price ?? sale.price, currency: batch?.currency ?? router.currency }
  }

  private async run(id: number, command: string, params: Params, opts: RunOptions = {}): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(id).run(command, params, opts)
    } catch (err) {
      throw routerError(err)
    }
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date()
  }
}
