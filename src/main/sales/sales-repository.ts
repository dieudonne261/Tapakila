import type { SaleTotal, SaleView } from '../../shared/api'
import type { DB } from '../db/database'
import type { SaleRecord } from './sale-record'

export interface SalesFilter {
  from: string
  to: string
  /** `null` : tous les routeurs. */
  routerId: number | null
}

export interface PricedSale extends Omit<SaleRecord, 'note'> {
  currency: string
}

interface RouterRef {
  id: number
  name: string
}

/** Nom actuel du routeur s'il existe encore, sinon celui de la vente. */
const FROM = 'from sales s left join routers r on r.id = s.router_id'
const WHERE = 'where s.sold_at >= @from and s.sold_at < @to and (@routerId is null or s.router_id = @routerId)'
const COUNTED = `${WHERE} and s.cancelled_at is null and s.currency = @currency`

/** Table `sales`. */
export class SalesRepository {
  constructor(private readonly db: DB) {}

  /** Ajoute les ventes inconnues et renvoie leur nombre. `price` n'est demandé que pour elles. */
  add(router: RouterRef, sales: readonly SaleRecord[], readAt: string, price: (sale: SaleRecord) => PricedSale): number {
    const known = this.db.prepare('select router_id as routerId from sales where record = ?')
    // Routeur supprimé puis rajouté : ses anciennes ventes lui reviennent au lieu d'entrer une deuxième fois.
    const adopt = this.db.prepare('update sales set router_id = ?, router_name = ? where record = ?')
    const insert = this.db.prepare(
      `insert into sales(router_id, router_name, record, sold_at, clock_lost, code, profile, price, currency, read_at)
       values (@routerId, @routerName, @record, @soldAt, @clockLost, @code, @profile, @price, @currency, @readAt)`
    )
    return this.db.transaction(() => {
      let added = 0
      for (const sale of sales) {
        const row = known.get(sale.record) as { routerId: number | null } | undefined
        if (row) {
          if (row.routerId === null) adopt.run(router.id, router.name, sale.record)
          continue
        }
        const { record, soldAt, clockLost, code, profile, price: amount, currency } = price(sale)
        insert.run({
          routerId: router.id, routerName: router.name, record, soldAt, clockLost: clockLost ? 1 : 0, code, profile,
          price: amount, currency, readAt
        })
        added += 1
      }
      return added
    })()
  }

  /** Devises de la période, la plus fréquente d'abord. */
  currencies(filter: SalesFilter): string[] {
    const rows = this.db.prepare(`select s.currency ${FROM} ${WHERE} group by s.currency order by count(*) desc, s.currency`)
    return (rows.all(filter) as { currency: string }[]).map((r) => r.currency)
  }

  total(filter: SalesFilter, currency: string): { count: number; amount: number } {
    return this.db
      .prepare(`select count(*) as count, coalesce(sum(s.price), 0) as amount ${FROM} ${COUNTED}`)
      .get({ ...filter, currency }) as { count: number; amount: number }
  }

  groups(filter: SalesFilter, currency: string, by: 'hour' | 'day' | 'profile' | 'router'): SaleTotal[] {
    const key = {
      hour: 'substr(s.sold_at, 12, 2)',
      day: 'substr(s.sold_at, 1, 10)',
      profile: 's.profile',
      router: "coalesce(r.name, s.router_name || ' (supprimé)')"
    }[by]
    return this.db
      .prepare(
        `select ${key} as name, count(*) as count, sum(s.price) as amount ${FROM} ${COUNTED}
         group by ${key} order by amount desc, count desc, name`
      )
      .all({ ...filter, currency }) as SaleTotal[]
  }

  list(filter: SalesFilter, currency: string, limit: number): { rows: SaleView[]; total: number } {
    const params = { ...filter, currency, limit }
    const where = `${WHERE} and s.currency = @currency`
    const { total } = this.db.prepare(`select count(*) as total ${FROM} ${where}`).get(params) as { total: number }
    const rows = this.db
      .prepare(
        `select s.id, s.sold_at as soldAt, s.code, s.profile, coalesce(r.name, s.router_name) as router, s.price,
           s.currency, s.clock_lost as clockLost, s.cancel_reason as cancelReason
         ${FROM} ${where} order by s.sold_at desc, s.id desc limit @limit`
      )
      .all(params) as (Omit<SaleView, 'clockLost'> & { clockLost: number })[]
    return { rows: rows.map((row) => ({ ...row, clockLost: row.clockLost === 1 })), total }
  }

  /** `undefined` : vente inconnue ou déjà annulée. */
  cancel(id: number, reason: string, at: string): { code: string; price: number; currency: string } | undefined {
    return this.db
      .prepare(
        `update sales set cancelled_at = ?, cancel_reason = ? where id = ? and cancelled_at is null
         returning code, price, currency`
      )
      .get(at, reason, id) as { code: string; price: number; currency: string } | undefined
  }
}
