import type { PayInput, PayResult, PaymentCancelResult, SubscriberPayment } from '../../shared/api'
import { nextDue } from '../../shared/due'
import { priceText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { localIso } from '../../shared/periods'
import type { AuditService } from '../audit/audit-service'
import type { CashService } from '../cash/cash-service'
import { AppError } from '../errors'
import type { SubscriberRepository } from './subscriber-repository'

export interface PaymentServiceDeps {
  repo: SubscriberRepository
  cash: Pick<CashService, 'receive' | 'giveBack'>
  audit: AuditService
  transaction: <T>(run: () => T) => T
  now?: () => Date
}

/** Paiements des abonnés : l'échéance, le paiement et la caisse changent ensemble. */
export class PaymentService {
  constructor(private readonly deps: PaymentServiceDeps) {}

  pay({ subscriberId, months, amount, dueOn }: PayInput): PayResult {
    const { repo, cash, audit } = this.deps
    const now = this.now()
    return this.deps.transaction(() => {
      const sub = repo.get(subscriberId)
      const currency = sub?.routerId == null ? undefined : repo.currency(sub.routerId)
      if (!sub || sub.routerId === null || currency === undefined) throw new AppError('NOT_FOUND')
      const next = nextDue({ ...sub, suspended: sub.state === 'suspended' }, months, localIso(now).slice(0, 10))
      // Déjà encaissé ou modifié : la date montrée au gérant n'est plus la bonne.
      if (next.dueOn !== dueOn) throw new AppError('PAYMENT_CHANGED')
      const movementId = cash.receive({
        routerId: sub.routerId,
        amount,
        reason: t('pppoe.pay.cashReason', { name: sub.name, n: months })
      })
      repo.addPayment({
        subscriberId, paidAt: now.toISOString(), months, amount, currency, movementId,
        dueBefore: sub.dueOn, dayBefore: sub.dueDay, dueAfter: next.dueOn
      })
      repo.setDue(subscriberId, next)
      audit.record('payment.add', `${sub.name}, ${months} mois, ${priceText(amount, currency)}, échéance ${next.dueOn}`)
      return { dueOn: next.dueOn, inCash: movementId !== null }
    })
  }

  payments({ subscriberId }: { subscriberId: number }): SubscriberPayment[] {
    const rows = this.deps.repo.payments(subscriberId)
    const last = rows.find((row) => row.cancelReason === null)?.id
    return rows.map(({ subscriberId: _s, dayBefore: _d, movementId: _m, ...row }) => ({ ...row, cancellable: row.id === last }))
  }

  /** Le dernier paiement seulement : annuler plus ancien fausserait les échéances suivantes. */
  cancel({ id, reason }: { id: number; reason: string }): PaymentCancelResult {
    const { repo, cash, audit } = this.deps
    return this.deps.transaction(() => {
      const payment = repo.payment(id)
      const sub = payment && repo.get(payment.subscriberId)
      if (!payment || !sub) throw new AppError('NOT_FOUND')
      if (repo.payments(sub.id).find((p) => p.cancelReason === null)?.id !== id) throw new AppError('PAYMENT_CHANGED')
      repo.cancelPayment(id, reason, this.now().toISOString())
      // Échéance corrigée à la main depuis : elle prime.
      const dueRestored = sub.dueOn === payment.dueAfter
      if (dueRestored) repo.setDue(sub.id, { dueOn: payment.dueBefore, dueDay: payment.dayBefore })
      const cashRemoved = payment.movementId !== null && cash.giveBack(payment.movementId)
      audit.record('payment.cancel', `${sub.name}, ${priceText(payment.amount, payment.currency)} : ${reason}`)
      return { dueRestored, cashRemoved }
    })
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date()
  }
}
