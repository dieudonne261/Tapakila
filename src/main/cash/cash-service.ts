import type {
  CashCloseInput,
  CashClosing,
  CashFigures,
  CashHistory,
  CashMoveKind,
  CashPrintInput,
  CashState
} from '../../shared/api'
import { gapText, priceText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { localIso, periodOf } from '../../shared/periods'
import type { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { PrintEngine } from '../print/print-service'
import { renderClosing, renderHistory } from './cash-report'
import { cents, type CashRepository } from './cash-repository'

/** Un routeur lent ne doit pas empêcher de clôturer : ses ventes iront dans la caisse suivante. */
const REFRESH_MAX_MS = 8000

export interface CashServiceDeps {
  repo: CashRepository
  sync: { refresh(): Promise<void> }
  settings: { get(): { businessName: string; currency: string } }
  engine: Pick<PrintEngine, 'logoUrl' | 'toPdf' | 'print' | 'save'>
  audit: AuditService
  now?: () => Date
}

const instant = (local: string): string => new Date(local).toISOString()

/** Caisse : une ouverture, des mouvements, une clôture définitive. */
export class CashService {
  constructor(private readonly deps: CashServiceDeps) {}

  state(): CashState {
    const { repo } = this.deps
    const session = repo.current()
    return {
      currency: session?.currency ?? this.deps.settings.get().currency,
      session: session ? { ...session, movements: repo.movements(session.id) } : null,
      previous: repo.lastClosing() ?? null,
      routers: repo.routers()
    }
  }

  async refresh(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limit = new Promise<void>((resolve) => (timer = setTimeout(resolve, REFRESH_MAX_MS)))
    await Promise.race([this.deps.sync.refresh(), limit]).finally(() => clearTimeout(timer))
  }

  open({ float }: { float: number }): void {
    const { repo, audit, settings } = this.deps
    if (repo.current()) throw new AppError('CASH_OPEN')
    const { currency } = settings.get()
    repo.open(this.now().toISOString(), float, currency)
    audit.record('cash.open', priceText(float, currency))
  }

  move(input: { kind: CashMoveKind; amount: number; reason: string }): number {
    const { repo, audit } = this.deps
    const session = this.session()
    const id = repo.addMovement(session.id, this.now().toISOString(), input)
    audit.record('cash.movement', `${t(`cash.kinds.${input.kind}`)}, ${priceText(input.amount, session.currency)} : ${input.reason}`)
    return id
  }

  /** L'argent de ce routeur entre dans la caisse ouverte en ce moment. */
  accepts(routerId: number): boolean {
    const { repo } = this.deps
    const router = repo.routers().find((r) => r.id === routerId)
    return router?.inCash === true && router.currency === repo.current()?.currency
  }

  /** Paiement d'un abonné ; `null` : gardé hors de la caisse. */
  receive({ routerId, amount, reason }: { routerId: number; amount: number; reason: string }): number | null {
    return amount > 0 && this.accepts(routerId) ? this.move({ kind: 'in', amount, reason }) : null
  }

  /** Retire l'entrée d'un paiement annulé ; `false` : sa caisse est clôturée et ne change plus. */
  giveBack(movementId: number): boolean {
    const session = this.deps.repo.current()
    if (!session || !this.deps.repo.movements(session.id).some((m) => m.id === movementId)) return false
    this.removeMovement({ id: movementId })
    return true
  }

  removeMovement({ id }: { id: number }): void {
    const session = this.session()
    const move = this.deps.repo.removeMovement(session.id, id)
    if (!move) throw new AppError('NOT_FOUND')
    this.deps.audit.record(
      'cash.movement-remove',
      `${t(`cash.kinds.${move.kind}`)}, ${priceText(move.amount, session.currency)} : ${move.reason}`
    )
  }

  close({ counted, unused, comment, expected }: CashCloseInput): CashClosing {
    const { repo, audit } = this.deps
    return repo.transaction(() => {
      const session = this.session()
      // Vente arrivée ou annulée pendant la saisie : l'écart affiché n'est plus le bon.
      if (session.expected !== expected) throw new AppError('CASH_CHANGED')
      const total = cents(session.expected + unused)
      const gap = cents(counted - total)
      if (gap !== 0 && comment === '') throw new AppError('INVALID_INPUT', 'comment')
      const closing = { ...session, closedAt: this.now().toISOString(), unused, expected: total, counted, gap, comment }
      repo.close(closing)
      const { currency } = session
      audit.record(
        'cash.close',
        `${priceText(counted, currency)}, ${gapText(gap, currency)}${comment === '' ? '' : ` : ${comment}`}`
      )
      return closing
    })
  }

  history({ day }: { day: string }): CashHistory {
    const period = periodOf('month', day, localIso(this.now()))
    const closings = this.deps.repo.closings(instant(period.from), instant(period.to))
    const sum = (gaps: number[]): number => cents(gaps.reduce((a, b) => a + b, 0))
    const totals = [...new Set(closings.map((c) => c.currency))].map((currency) => {
      const gaps = closings.filter((c) => c.currency === currency).map((c) => c.gap)
      return { currency, missing: sum(gaps.filter((g) => g < 0)), extra: sum(gaps.filter((g) => g > 0)) }
    })
    return { period, closings, totals }
  }

  setRouters({ ids }: { ids: number[] }): void {
    const { repo, audit } = this.deps
    repo.setRouters(ids)
    const names = repo.routers().filter((r) => r.inCash).map((r) => r.name)
    audit.record('cash.routers', names.join(', '))
  }

  /** `false` : annulé dans la fenêtre de Windows. */
  async print({ target, output }: CashPrintInput): Promise<boolean> {
    const { engine, settings } = this.deps
    const { title, html } = this.document(target)
    const pdf = await engine.toPdf(html, { footer: `${settings.get().businessName}, ${title}` })
    // Le nom du fichier : sans les caractères refusés par Windows.
    return output === 'pdf' ? engine.save(pdf, `${title.replaceAll('/', '-')}.pdf`) : engine.print(pdf)
  }

  private document(target: CashPrintInput['target']): { title: string; html: string } {
    const { repo, engine, settings } = this.deps
    const header = { businessName: settings.get().businessName, logoUrl: engine.logoUrl, printedAt: this.now() }
    if ('day' in target) return renderHistory(this.history(target), header)
    const closing = repo.closing(target.id)
    if (!closing) throw new AppError('NOT_FOUND')
    return renderClosing(closing, repo.movements(closing.id), header)
  }

  private session(): CashFigures {
    const session = this.deps.repo.current()
    if (!session) throw new AppError('CASH_CLOSED')
    return session
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date()
  }
}
