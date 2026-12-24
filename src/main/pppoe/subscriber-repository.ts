import type { SubscriberPayment } from '../../shared/api'
import { dayOfMonth } from '../../shared/due'
import type { DB } from '../db/database'

/** Dernier état lu sur le routeur ; `absent` : compte supprimé ailleurs. */
export type TrackedState = 'active' | 'suspended' | 'absent'

export interface Tracked {
  id: number
  /** `null` : routeur supprimé. */
  routerId: number | null
  name: string
  phone: string
  monthly: number
  dueOn: string
  dueDay: number
  state: TrackedState
}

export interface TrackInput {
  routerId: number
  routerName: string
  name: string
  phone: string
  monthly: number
  dueOn: string
}

export interface PaymentRow extends Omit<SubscriberPayment, 'cancellable' | 'cash'> {
  subscriberId: number
  dayBefore: number
  movementId: number | null
  cash: SubscriberPayment['cash']
}

const TRACKED = 'select id, router_id as routerId, name, phone, monthly, due_on as dueOn, due_day as dueDay, state from subscribers'
const PAYMENTS = `select p.id, p.subscriber_id as subscriberId, p.paid_at as paidAt, p.months, p.amount, p.currency,
    p.due_before as dueBefore, p.day_before as dayBefore, p.due_after as dueAfter, p.cash_movement_id as movementId,
    p.cancel_reason as cancelReason,
    case when c.id is null then 'none' when c.closed_at is null then 'open' else 'closed' end as cash
  from subscriber_payments p
  left join cash_movements m on m.id = p.cash_movement_id
  left join cash_sessions c on c.id = m.session_id`

/** Tables `subscribers` et `subscriber_payments`. */
export class SubscriberRepository {
  constructor(private readonly db: DB) {}

  /** Abonnés suivis d'un routeur ; ceux d'un routeur supprimé puis rajouté sous le même nom lui reviennent. */
  list(routerId: number, routerName: string): Tracked[] {
    this.db.prepare('update subscribers set router_name = ? where router_id = ? and router_name <> ?').run(routerName, routerId, routerName)
    this.db
      .prepare(
        `update subscribers set router_id = @routerId where router_id is null and router_name = @routerName and removed_at is null
           and name not in (select name from subscribers where router_id = @routerId and removed_at is null)
           -- Deux routeurs du même nom supprimés l'un après l'autre : le suivi le plus récent.
           and id in (select max(id) from subscribers where router_id is null and router_name = @routerName and removed_at is null group by name)`
      )
      .run({ routerId, routerName })
    return this.db.prepare(`${TRACKED} where router_id = ? and removed_at is null order by name`).all(routerId) as Tracked[]
  }

  get(id: number): Tracked | undefined {
    return this.db.prepare(`${TRACKED} where id = ? and removed_at is null`).get(id) as Tracked | undefined
  }

  find(routerId: number, name: string): Tracked | undefined {
    return this.db.prepare(`${TRACKED} where router_id = ? and name = ? and removed_at is null`).get(routerId, name) as
      | Tracked
      | undefined
  }

  /** Commence le suivi d'un compte, ou le met à jour. */
  track(input: TrackInput, at: string): number {
    const known = this.find(input.routerId, input.name)
    // Échéance inchangée : le jour voulu (31) ne devient pas celui d'un mois court (28).
    const dueDay = known?.dueOn === input.dueOn ? known.dueDay : dayOfMonth(input.dueOn)
    const { phone, monthly, dueOn } = input
    if (known) {
      this.db
        .prepare('update subscribers set phone = ?, monthly = ?, due_on = ?, due_day = ? where id = ?')
        .run(phone, monthly, dueOn, dueDay, known.id)
      return known.id
    }
    const result = this.db
      .prepare(
        `insert into subscribers(router_id, router_name, name, phone, monthly, due_on, due_day, created_at)
         values (@routerId, @routerName, @name, @phone, @monthly, @dueOn, @dueDay, @at)`
      )
      .run({ ...input, dueDay, at })
    return Number(result.lastInsertRowid)
  }

  setState(id: number, state: TrackedState): void {
    this.db.prepare('update subscribers set state = ? where id = ? and state <> ?').run(state, id, state)
  }

  setDue(id: number, due: { dueOn: string; dueDay: number }): void {
    this.db.prepare('update subscribers set due_on = ?, due_day = ? where id = ?').run(due.dueOn, due.dueDay, id)
  }

  /** Fin du suivi ; les paiements restent. */
  remove(id: number, at: string): void {
    this.db.prepare('update subscribers set removed_at = ? where id = ? and removed_at is null').run(at, id)
  }

  /** Abonnés actifs des routeurs enregistrés : en retard, et en tout. */
  late(today: string): { late: number; total: number } {
    return this.db
      .prepare(
        `select count(case when due_on < ? then 1 end) as late, count(*) as total
         from subscribers where state = 'active' and removed_at is null and router_id is not null`
      )
      .get(today) as { late: number; total: number }
  }

  currency(routerId: number): string | undefined {
    const row = this.db.prepare('select currency from routers where id = ?').get(routerId) as { currency: string } | undefined
    return row?.currency
  }

  addPayment(input: Omit<PaymentRow, 'id' | 'cash' | 'cancelReason'>): void {
    this.db
      .prepare(
        `insert into subscriber_payments(subscriber_id, paid_at, months, amount, currency, due_before, day_before, due_after, cash_movement_id)
         values (@subscriberId, @paidAt, @months, @amount, @currency, @dueBefore, @dayBefore, @dueAfter, @movementId)`
      )
      .run(input)
  }

  payment(id: number): PaymentRow | undefined {
    return this.db.prepare(`${PAYMENTS} where p.id = ?`).get(id) as PaymentRow | undefined
  }

  /** Les plus récents d'abord. */
  payments(subscriberId: number): PaymentRow[] {
    return this.db.prepare(`${PAYMENTS} where p.subscriber_id = ? order by p.id desc`).all(subscriberId) as PaymentRow[]
  }

  cancelPayment(id: number, reason: string, at: string): void {
    this.db.prepare('update subscriber_payments set cancelled_at = ?, cancel_reason = ? where id = ?').run(at, reason, id)
  }

  /** Total reçu entre deux instants (ISO, fin exclue), abonnés supprimés compris. */
  received(routerId: number, currency: string, from: string, to: string): { count: number; amount: number } {
    return this.db
      .prepare(
        `select count(*) as count, coalesce(sum(p.amount), 0) as amount
         from subscriber_payments p join subscribers s on s.id = p.subscriber_id
         where s.router_id = ? and p.currency = ? and p.paid_at >= ? and p.paid_at < ? and p.cancelled_at is null`
      )
      .get(routerId, currency, from, to) as { count: number; amount: number }
  }
}
