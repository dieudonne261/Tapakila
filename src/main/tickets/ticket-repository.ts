import type { TicketMode, TicketState, TicketView } from '../../shared/api'
import type { CodeKind } from '../../shared/ticket-codes'
import type { DB } from '../db/database'

export interface NewBatch {
  routerId: number
  routerName: string
  profile: string
  price: number
  currency: string
  validity: string
  mode: TicketMode
  /** Forme des codes, pour en refaire un semblable. */
  prefix: string
  kind: CodeKind
  length: number
  note: string
  comment: string
  timeLimit: string
  dataLimit: number | null
  createdAt: string
}

export interface BatchRow extends Omit<NewBatch, 'routerId'> {
  id: number
  /** `null` : routeur supprimé depuis. */
  routerId: number | null
  quantity: number
  cancelledAt: string | null
  printedAt: string | null
  created: number
  failed: number
  cancelled: number
}

export interface Code {
  code: string
  password: string
}

export interface TicketChange {
  id: number
  state: TicketState
  error?: string
}

const BATCHES = `select b.id, b.router_id as routerId, b.router_name as routerName, b.profile, b.price, b.currency,
  b.validity, b.mode, b.prefix, b.code_kind as kind, b.code_length as length, b.quantity, b.note, b.comment, b.time_limit as timeLimit, b.data_limit as dataLimit,
  b.created_at as createdAt, b.cancelled_at as cancelledAt, b.printed_at as printedAt,
  (select count(*) from tickets t where t.batch_id = b.id and t.state = 'created') as created,
  (select count(*) from tickets t where t.batch_id = b.id and t.state = 'failed') as failed,
  (select count(*) from tickets t where t.batch_id = b.id and t.state = 'cancelled') as cancelled
  from ticket_batches b`

/** Tables `ticket_batches` et `tickets`. */
export class TicketRepository {
  constructor(private readonly db: DB) {}

  /** Lot et codes enregistrés ensemble, ou pas du tout. */
  insertBatch(batch: NewBatch, codes: readonly Code[]): number {
    return this.db.transaction(() => {
      const info = this.db
        .prepare(
          `insert into ticket_batches(router_id, router_name, profile, price, currency, validity, mode, prefix, code_kind,
             code_length, quantity, note, comment, time_limit, data_limit, created_at)
           values (@routerId, @routerName, @profile, @price, @currency, @validity, @mode, @prefix, @kind,
             @length, @quantity, @note, @comment, @timeLimit, @dataLimit, @createdAt)`
        )
        .run({ ...batch, quantity: codes.length })
      const id = Number(info.lastInsertRowid)
      const insert = this.db.prepare('insert into tickets(batch_id, code, password) values (?, ?, ?)')
      for (const c of codes) insert.run(id, c.code, c.password)
      return id
    })()
  }

  list(routerId: number, limit = 200): BatchRow[] {
    return this.db.prepare(`${BATCHES} where b.router_id = ? order by b.id desc limit ?`).all(routerId, limit) as BatchRow[]
  }

  get(id: number): BatchRow | undefined {
    return this.db.prepare(`${BATCHES} where b.id = ?`).get(id) as BatchRow | undefined
  }

  tickets(batchId: number): TicketView[] {
    return this.db
      .prepare('select id, code, password, state, error from tickets where batch_id = ? order by id')
      .all(batchId) as TicketView[]
  }

  saveStates(changes: readonly TicketChange[]): void {
    const update = this.db.prepare('update tickets set state = ?, error = ? where id = ?')
    this.db.transaction(() => {
      for (const c of changes) update.run(c.state, c.error ?? null, c.id)
    })()
  }

  replaceCode(ticketId: number, next: Code): void {
    this.db.prepare('update tickets set code = ?, password = ? where id = ?').run(next.code, next.password, ticketId)
  }

  /** Clôt l'annulation : ce qui n'a jamais été créé est annulé aussi. */
  markCancelled(batchId: number, at: string): void {
    this.db.transaction(() => {
      this.db
        .prepare("update tickets set state = 'cancelled', error = null where batch_id = ? and state in ('pending', 'failed')")
        .run(batchId)
      this.db.prepare('update ticket_batches set cancelled_at = ? where id = ?').run(at, batchId)
    })()
  }

  markPrinted(batchId: number, at: string): void {
    this.db.prepare('update ticket_batches set printed_at = ? where id = ?').run(at, batchId)
  }

  /**
   * Lot d'un code sur ce routeur, le plus récent d'abord. `note` (commentaire du ticket) retrouve aussi le lot d'un
   * routeur supprimé puis rajouté.
   */
  batchOf(
    routerId: number,
    code: string,
    note = ''
  ): { comment: string; timeLimit: string; price: number; currency: string } | undefined {
    return this.db
      .prepare(
        `select b.comment, b.time_limit as timeLimit, b.price, b.currency
         from tickets t join ticket_batches b on b.id = t.batch_id
         where t.code = ? and (b.router_id = ? or (b.router_id is null and b.comment = ?)) order by b.id desc limit 1`
      )
      .get(code, routerId, note) as { comment: string; timeLimit: string; price: number; currency: string } | undefined
  }

  codeExists(routerId: number, code: string): boolean {
    return (
      this.db
        .prepare('select 1 from tickets t join ticket_batches b on b.id = t.batch_id where t.code = ? and b.router_id = ?')
        .get(code, routerId) !== undefined
    )
  }

  commentExists(routerId: number, comment: string): boolean {
    return (
      this.db.prepare('select 1 from ticket_batches where router_id = ? and comment = ?').get(routerId, comment) !== undefined
    )
  }
}
