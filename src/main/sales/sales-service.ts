import type { ExportFormat, ProfileView, SalesQuery, SalesReport, SilentProfile } from '../../shared/api'
import { periodText, priceText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { bucketKeys, localIso, periodOf } from '../../shared/periods'
import type { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { PrintEngine } from '../print/print-service'
import { renderReport, reportWorkbook } from './report-export'
import type { SalesRepository } from './sales-repository'

/** Lignes montrées à l'écran ; Excel les contient toutes. */
const SHOWN = 200
/** SQLite : aucune limite. */
const ALL = -1

export interface SalesServiceDeps {
  repo: SalesRepository
  sync: { lastReadAt(routerId: number): string | null }
  routers: { list(): { id: number; name: string; currency: string }[]; statuses(): { id: number; state: string }[] }
  profiles: { list(routerId: number): Promise<ProfileView[]> }
  settings: { get(): { businessName: string } }
  engine: Pick<PrintEngine, 'logoUrl' | 'toPdf' | 'save'>
  audit: AuditService
  /** Prévient l'interface après une annulation. */
  changed: () => void
  now?: () => Date
}

export class SalesService {
  constructor(private readonly deps: SalesServiceDeps) {}

  report(query: SalesQuery, limit = SHOWN): SalesReport {
    const { repo, routers, sync } = this.deps
    const { kind, day, routerId } = query
    const period = periodOf(kind, day, localIso(this.now()))
    const filter = { from: period.from, to: period.to, routerId }
    const currencies = repo.currencies(filter)
    const scope = routers.list().filter((r) => routerId === null || r.id === routerId)
    // Des devises différentes ne s'additionnent pas : une seule à la fois.
    const currency =
      query.currency !== null && currencies.includes(query.currency)
        ? query.currency
        : (currencies[0] ?? scope[0]?.currency ?? '')
    const byKey = new Map(repo.groups(filter, currency, kind === 'day' ? 'hour' : 'day').map((g) => [g.name, g]))
    const { rows, total } = repo.list(filter, currency, limit)
    const reads = scope.map((r) => sync.lastReadAt(r.id)).filter((at) => at !== null)
    return {
      period,
      currency,
      currencies,
      total: repo.total(filter, currency),
      previous: repo.total({ from: period.previousFrom, to: period.previousTo, routerId }, currency),
      buckets: bucketKeys(kind, period).map((name) => byKey.get(name) ?? { name, count: 0, amount: 0 }),
      byProfile: repo.groups(filter, currency, 'profile'),
      byRouter: repo.groups(filter, currency, 'router'),
      sales: rows,
      salesTotal: total,
      lastReadAt: reads.sort()[0] ?? null
    }
  }

  cancel({ id, reason }: { id: number; reason: string }): void {
    const sale = this.deps.repo.cancel(id, reason, this.now().toISOString())
    if (!sale) throw new AppError('NOT_FOUND')
    this.deps.audit.record('sale.cancel', `${sale.code}, ${priceText(sale.price, sale.currency)} : ${reason}`)
    this.deps.changed()
  }

  /** Profils payants dont le routeur ne note pas les ventes : elles manqueraient aux rapports sans que rien ne le dise. */
  async silentProfiles(): Promise<SilentProfile[]> {
    const { routers, profiles } = this.deps
    const online = new Set(routers.statuses().filter((s) => s.state === 'online').map((s) => s.id))
    const lists = await Promise.all(
      routers
        .list()
        .filter((r) => online.has(r.id))
        .map(async (router) => {
          // Un routeur qui ne répond pas n'empêche pas de signaler les autres.
          const list = await profiles.list(router.id).catch(() => [])
          return list
            .filter((p) => (p.price ?? 0) > 0 && !p.expire.endsWith('-record'))
            .map((p) => ({ routerId: router.id, router: router.name, profile: p.name }))
        })
    )
    return lists.flat()
  }

  /** `false` : enregistrement annulé. */
  async export({ query, format }: { query: SalesQuery; format: ExportFormat }): Promise<boolean> {
    const { engine, routers, settings } = this.deps
    const report = this.report(query, ALL)
    const period = periodText(query.kind, report.period.from)
    const header = {
      kind: query.kind,
      period,
      scope: routers.list().find((r) => r.id === query.routerId)?.name ?? t('sales.allRouters'),
      businessName: settings.get().businessName,
      logoUrl: engine.logoUrl,
      printedAt: this.now().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    }
    const data =
      format === 'xlsx'
        ? reportWorkbook(report, header)
        : await engine.toPdf(renderReport(report, header), { footer: `${header.businessName}, ${header.scope}, ${period}` })
    return engine.save(data, `${t('sales.reportTitle', { period })}.${format}`)
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date()
  }
}
