// Hotspot en mémoire pour le faux routeur : profils, tickets et tâches planifiées. Les scripts ne sont pas exécutés.
import { AppError } from '../../errors'
import type { Params, Row, RunOptions } from '../client'
import type { FakeHandler } from './fake-router'

export interface FakeHotspotSeed {
  profiles?: Row[]
  users?: Row[]
  schedulers?: Row[]
  /** Connectés : `{ user }`. */
  active?: Row[]
}

export interface FakeHotspot {
  profiles: Row[]
  users: Row[]
  schedulers: Row[]
  active: Row[]
  run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]>
  /** À passer à `startFakeRouter`. */
  handlers: Record<string, FakeHandler>
}

const PROFILES = '/ip/hotspot/user/profile'
const USERS = '/ip/hotspot/user'
const SCHEDULERS = '/system/scheduler'
const ACTIVE = '/ip/hotspot/active'

export function createFakeHotspot(seed: FakeHotspotSeed = {}): FakeHotspot {
  let nextId = 1
  const withId = (row: Row): Row => ({ '.id': `*${(nextId++).toString(16).toUpperCase()}`, ...row })
  const tables: Record<string, Row[]> = {
    [PROFILES]: [{ name: 'default', 'shared-users': '1', default: 'true' }, ...(seed.profiles ?? [])].map(withId),
    [USERS]: (seed.users ?? []).map(withId),
    [SCHEDULERS]: (seed.schedulers ?? []).map(withId),
    [ACTIVE]: (seed.active ?? []).map(withId)
  }

  function apply(command: string, params: Record<string, string>, query: string[]): Row[] {
    const cut = command.lastIndexOf('/')
    const table = tables[command.slice(0, cut)]
    const action = command.slice(cut + 1)
    if (!table) throw new AppError('ROUTER_TRAP', 'no such command')
    if (action === 'print') {
      const filters = query.map((q) => /^\?([^=]+)=(.*)$/s.exec(q)).filter((m) => m !== null)
      return table.filter((row) => filters.every((m) => (row[m[1]!] ?? '') === m[2])).map((row) => ({ ...row }))
    }
    const { '.id': id, ...values } = params
    const taken = table.some((row) => row['.id'] !== id && row['name'] === values['name'])
    if (taken && table === tables[USERS]) {
      throw new AppError('ROUTER_TRAP', 'failure: already have user with this name for this server')
    }
    if (taken) throw new AppError('ROUTER_TRAP', 'failure: item with such name already exists')
    if (action === 'add' && table === tables[USERS] && !tables[PROFILES]!.some((p) => p['name'] === values['profile'])) {
      throw new AppError('ROUTER_TRAP', 'input does not match any value of profile')
    }
    if (action === 'add') {
      table.push(withId(values))
      return []
    }
    const index = table.findIndex((row) => row['.id'] === id)
    if (index < 0) throw new AppError('ROUTER_TRAP', 'no such item')
    if (action === 'set') table[index] = { ...table[index], ...values }
    else if (action === 'remove') table.splice(index, 1)
    else throw new AppError('ROUTER_TRAP', 'no such command')
    return []
  }

  const handler: FakeHandler = (words) => {
    const [command = '', ...rest] = words
    const params: Record<string, string> = {}
    for (const w of rest) {
      const match = /^=([^=]+)=(.*)$/s.exec(w)
      if (match) params[match[1]!] = match[2]!
    }
    try {
      const rows = apply(command, params, rest.filter((w) => w.startsWith('?')))
      return [...rows.map((row) => ['!re', ...Object.entries(row).map(([k, v]) => `=${k}=${v}`)]), ['!done']]
    } catch (err) {
      return [['!trap', `=message=${err instanceof AppError ? (err.detail ?? '') : String(err)}`], ['!done']]
    }
  }

  return {
    profiles: tables[PROFILES]!,
    users: tables[USERS]!,
    schedulers: tables[SCHEDULERS]!,
    active: tables[ACTIVE]!,
    async run(command, params = {}, opts = {}) {
      const text = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))
      return apply(command, text, opts.query ?? [])
    },
    handlers: Object.fromEntries(
      Object.keys(tables).flatMap((path) => ['print', 'add', 'set', 'remove'].map((a) => [`${path}/${a}`, handler]))
    )
  }
}
