import type { CashClosing, CashFigures, CashMovement, CashMoveKind, CashRouter } from '../../shared/api'
import { localIso } from '../../shared/periods'
import type { DB } from '../db/database'

interface OpenRow {
  id: number
  currency: string
  openedAt: string
  float: number
  carried: number
  afterSaleId: number
}

interface ClosedRow extends Omit<OpenRow, 'afterSaleId'> {
  closedAt: string
  salesCount: number
  salesAmount: number
  lateCount: number
  lateAmount: number
  entries: number
  exits: number
  unused: number
  expected: number
  counted: number
  comment: string
}

const CLOSED = `select id, currency, opened_at as openedAt, opening_float as float, carried, closed_at as closedAt,
  sales_count as salesCount, sales_amount as salesAmount, late_count as lateCount, late_amount as lateAmount,
  entries, exits, unused, expected, counted, comment
  from cash_sessions where closed_at is not null`

/** Les prix du routeur peuvent avoir des décimales : sans arrondi, 0,1 + 0,2 donnerait un écart. */
export const cents = (amount: number): number => Math.round(amount * 100) / 100

function toClosing(row: ClosedRow): CashClosing {
  const { salesCount, salesAmount, lateCount, lateAmount, ...rest } = row
  return {
    ...rest,
    sales: { count: salesCount, amount: salesAmount },
    late: { count: lateCount, amount: lateAmount },
    gap: cents(row.counted - row.expected)
  }
}

/** Tables `cash_sessions` et `cash_movements`. */
export class CashRepository {
  constructor(private readonly db: DB) {}

  transaction<T>(run: () => T): T {
    return this.db.transaction(run)()
  }

  /** Caisse ouverte, avec ses totaux du moment. */
  current(): CashFigures | undefined {
    const row = this.db
      .prepare(
        `select id, currency, opened_at as openedAt, opening_float as float, carried, after_sale_id as afterSaleId
         from cash_sessions where closed_at is null`
      )
      .get() as OpenRow | undefined
    if (!row) return undefined
    const { afterSaleId, ...session } = row
    const { sales, late } = this.sales(afterSaleId, row.currency)
    const { entries, exits } = this.db
      .prepare(
        `select coalesce(sum(case kind when 'in' then amount end), 0) as entries,
           coalesce(sum(case kind when 'out' then amount end), 0) as exits
         from cash_movements where session_id = ?`
      )
      .get(row.id) as { entries: number; exits: number }
    const expected = cents(row.float + sales.amount + entries - exits - row.carried)
    return { ...session, sales, late, entries, exits, expected }
  }

  /**
   * La première caisse part des ventes déjà lues ; les suivantes, de la clôture précédente. Les tickets payés d'avance
   * dans une autre devise ne sont pas repris.
   */
  open(openedAt: string, float: number, currency: string): void {
    this.db
      .prepare(
        `insert into cash_sessions(currency, opened_at, opening_float, carried, after_sale_id) values (
           @currency, @openedAt, @float,
           coalesce((select iif(currency = @currency, unused, 0) from cash_sessions order by id desc limit 1), 0),
           coalesce((select last_sale_id from cash_sessions order by id desc limit 1), (select max(id) from sales), 0)
         )`
      )
      .run({ openedAt, float, currency })
  }

  close(closing: CashClosing): void {
    const { sales, late, ...values } = closing
    this.db
      .prepare(
        `update cash_sessions set closed_at = @closedAt, last_sale_id = coalesce((select max(id) from sales), 0),
           sales_count = @salesCount, sales_amount = @salesAmount, late_count = @lateCount, late_amount = @lateAmount,
           entries = @entries, exits = @exits, unused = @unused, expected = @expected, counted = @counted, comment = @comment
         where id = @id and closed_at is null`
      )
      .run({
        id: values.id, closedAt: values.closedAt, entries: values.entries, exits: values.exits, unused: values.unused,
        expected: values.expected, counted: values.counted, comment: values.comment,
        salesCount: sales.count, salesAmount: sales.amount, lateCount: late.count, lateAmount: late.amount
      })
  }

  lastClosing(): CashClosing | undefined {
    return this.closed('order by id desc limit 1')[0]
  }

  closing(id: number): CashClosing | undefined {
    return this.closed('and id = ?', id)[0]
  }

  /** Clôtures entre deux instants (ISO, fin exclue), les plus récentes d'abord. */
  closings(from: string, to: string): CashClosing[] {
    return this.closed('and closed_at >= ? and closed_at < ? order by closed_at desc, id desc', from, to)
  }

  movements(sessionId: number): CashMovement[] {
    return this.db
      .prepare('select id, at, kind, amount, reason from cash_movements where session_id = ? order by id desc')
      .all(sessionId) as CashMovement[]
  }

  addMovement(sessionId: number, at: string, move: { kind: CashMoveKind; amount: number; reason: string }): number {
    const result = this.db
      .prepare('insert into cash_movements(session_id, at, kind, amount, reason) values (?, ?, ?, ?, ?)')
      .run(sessionId, at, move.kind, move.amount, move.reason)
    return Number(result.lastInsertRowid)
  }

  /** `undefined` : mouvement inconnu ou d'une autre caisse. */
  removeMovement(sessionId: number, id: number): Pick<CashMovement, 'kind' | 'amount' | 'reason'> | undefined {
    return this.db
      .prepare('delete from cash_movements where id = ? and session_id = ? returning kind, amount, reason')
      .get(id, sessionId) as Pick<CashMovement, 'kind' | 'amount' | 'reason'> | undefined
  }

  routers(): CashRouter[] {
    const rows = this.db
      .prepare('select id, name, currency, in_cash as inCash from routers order by name collate nocase')
      .all() as (Omit<CashRouter, 'inCash'> & { inCash: number })[]
    return rows.map((row) => ({ ...row, inCash: row.inCash === 1 }))
  }

  setRouters(ids: readonly number[]): void {
    this.db.prepare('update routers set in_cash = id in (select value from json_each(?))').run(JSON.stringify(ids))
  }

  private closed(rest: string, ...params: unknown[]): CashClosing[] {
    return (this.db.prepare(`${CLOSED} ${rest}`).all(...params) as ClosedRow[]).map(toClosing)
  }

  /** Ventes lues depuis la clôture précédente, sauf celles d'avant la première ouverture ou d'avant l'ajout du routeur. */
  private sales(afterSaleId: number, currency: string): Pick<CashFigures, 'sales' | 'late'> {
    const { first, previous } = this.db
      .prepare('select min(opened_at) as first, max(closed_at) as previous from cash_sessions')
      .get() as { first: string; previous: string | null }
    const row = this.db
      .prepare(
        `select count(*) as count, coalesce(sum(s.price), 0) as amount,
           count(case when s.sold_at < @previous then 1 end) as lateCount,
           coalesce(sum(case when s.sold_at < @previous then s.price end), 0) as lateAmount
         from sales s left join routers r on r.id = s.router_id
         where s.id > @afterSaleId and s.cancelled_at is null and s.currency = @currency and s.sold_at >= @first
           -- Routeur supprimé depuis : son argent est déjà dans le tiroir.
           and coalesce(r.in_cash, 1) = 1
           -- Vente lue avant l'ajout : le routeur a été supprimé puis rajouté, elle compte toujours.
           and (r.id is null or s.read_at < r.created_at
             or s.sold_at >= strftime('%Y-%m-%dT%H:%M:%S', r.created_at, 'localtime'))`
      )
      .get({
        afterSaleId,
        currency,
        first: localIso(new Date(first)),
        previous: previous === null ? '' : localIso(new Date(previous))
      }) as { count: number; amount: number; lateCount: number; lateAmount: number }
    return {
      sales: { count: row.count, amount: cents(row.amount) },
      late: { count: row.lateCount, amount: cents(row.lateAmount) }
    }
  }
}
