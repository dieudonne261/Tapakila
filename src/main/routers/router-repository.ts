import type { DB } from '../db/database'
import { AppError } from '../errors'

export interface RouterRow {
  id: number
  name: string
  host: string
  port: number
  useTls: boolean
  username: string
  passwordEnc: Buffer
  hotspotName: string
  currency: string
  wifiName: string
  loginAddress: string
  createdAt: string
  updatedAt: string
}

export type NewRouterRow = Omit<RouterRow, 'id' | 'wifiName' | 'loginAddress' | 'createdAt' | 'updatedAt'>

interface DbRow {
  id: number
  name: string
  host: string
  port: number
  use_tls: number
  username: string
  password_enc: Buffer
  hotspot_name: string
  currency: string
  wifi_name: string
  login_address: string
  created_at: string
  updated_at: string
}

const COLUMNS =
  'id, name, host, port, use_tls, username, password_enc, hotspot_name, currency, wifi_name, login_address, created_at, updated_at'

function toRow(r: DbRow): RouterRow {
  return {
    id: r.id,
    name: r.name,
    host: r.host,
    port: r.port,
    useTls: r.use_tls === 1,
    username: r.username,
    passwordEnc: r.password_enc,
    hotspotName: r.hotspot_name,
    currency: r.currency,
    wifiName: r.wifi_name,
    loginAddress: r.login_address,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }
}

function params(r: NewRouterRow): unknown[] {
  return [r.name, r.host, r.port, r.useTls ? 1 : 0, r.username, r.passwordEnc, r.hotspotName, r.currency]
}

/** Nom déjà pris (contrainte UNIQUE sans tenir compte de la casse) → DUPLICATE_NAME. */
function uniqueName<T>(fn: () => T): T {
  try {
    return fn()
  } catch (err) {
    if (typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new AppError('DUPLICATE_NAME')
    }
    throw err
  }
}

/** Table `routers`. */
export class RouterRepository {
  constructor(private readonly db: DB) {}

  list(): RouterRow[] {
    return (this.db.prepare(`select ${COLUMNS} from routers order by name collate nocase, id`).all() as DbRow[]).map(toRow)
  }

  get(id: number): RouterRow | undefined {
    const row = this.db.prepare(`select ${COLUMNS} from routers where id = ?`).get(id) as DbRow | undefined
    return row && toRow(row)
  }

  insert(r: NewRouterRow): number {
    return uniqueName(() => {
      const info = this.db
        .prepare(
          'insert into routers(name, host, port, use_tls, username, password_enc, hotspot_name, currency) values (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(...params(r))
      return Number(info.lastInsertRowid)
    })
  }

  update(id: number, r: NewRouterRow): void {
    uniqueName(() =>
      this.db
        .prepare(
          `update routers set name = ?, host = ?, port = ?, use_tls = ?, username = ?, password_enc = ?, hotspot_name = ?,
             currency = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = ?`
        )
        .run(...params(r), id)
    )
  }

  setTicketInfo(id: number, wifiName: string, loginAddress: string): void {
    this.db.prepare('update routers set wifi_name = ?, login_address = ? where id = ?').run(wifiName, loginAddress, id)
  }

  delete(id: number): boolean {
    return this.db.prepare('delete from routers where id = ?').run(id).changes > 0
  }
}
