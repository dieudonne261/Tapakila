// Hotspot en mémoire pour le faux routeur : profils, tickets, clients en ligne et tâches planifiées. Les scripts ne sont pas exécutés.
import { AppError } from '../../errors'
import type { Params, Row, RunOptions } from '../client'
import type { FakeHandler } from './fake-router'

/** Tables PPPoE, dans l'ordre : comptes, connexions, profils, serveurs, pools d'adresses. */
export interface FakePpp {
  secrets: Row[]
  active: Row[]
  profiles: Row[]
  servers: Row[]
  pools: Row[]
}

export interface FakeHotspotSeed {
  profiles?: Row[]
  users?: Row[]
  schedulers?: Row[]
  /** Connectés : `{ user }`. */
  active?: Row[]
  cookies?: Row[]
  hosts?: Row[]
  bindings?: Row[]
  leases?: Row[]
  ppp?: Partial<FakePpp>
  /** Ventes et autres scripts : `{ name, source, comment }`. */
  scripts?: Row[]
  /** Horloge du routeur ; sans elle, `/system/clock` répond l'heure du PC. */
  clock?: { date: string; time: string }
  /** RouterOS 7 : dates `2026-12-24`, `!empty` quand rien n'est trouvé, et mode de l'appareil. */
  v7?: { hotspot: 'yes' | 'no'; scheduler: 'yes' | 'no' }
}

export interface FakeHotspot {
  profiles: Row[]
  users: Row[]
  schedulers: Row[]
  active: Row[]
  cookies: Row[]
  hosts: Row[]
  bindings: Row[]
  leases: Row[]
  ppp: FakePpp
  scripts: Row[]
  clock: { date: string; time: string } | undefined
  run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]>
  /** À passer à `startFakeRouter`. */
  handlers: Record<string, FakeHandler>
}

const PROFILES = '/ip/hotspot/user/profile'
const USERS = '/ip/hotspot/user'
const SCHEDULERS = '/system/scheduler'
const ACTIVE = '/ip/hotspot/active'
const COOKIES = '/ip/hotspot/cookie'
const HOSTS = '/ip/hotspot/host'
const BINDINGS = '/ip/hotspot/ip-binding'
const LEASES = '/ip/dhcp-server/lease'
const PPP: Record<keyof FakePpp, string> = {
  secrets: '/ppp/secret',
  active: '/ppp/active',
  profiles: '/ppp/profile',
  servers: '/interface/pppoe-server/server',
  pools: '/ip/pool'
}
const SCRIPTS = '/system/script'
const CLOCK = '/system/clock'
const DEVICE_MODE = '/system/device-mode/print'

/** Requête de l'API : chaque `?champ=valeur` empile un résultat, `?#|` réunit les deux derniers ; tout doit être vrai. */
function matches(row: Row, query: readonly string[]): boolean {
  const bool = (text: string): string => (text === 'yes' ? 'true' : text === 'no' ? 'false' : text)
  const stack: boolean[] = []
  for (const word of query) {
    const match = /^\?([^=#]+)=(.*)$/s.exec(word)
    if (match) stack.push(bool(row[match[1]!] ?? '') === bool(match[2]!))
    else if (word === '?#|') {
      const [a, b] = [stack.pop() ?? false, stack.pop() ?? false]
      stack.push(a || b)
    }
  }
  return stack.every(Boolean)
}

function pcClock(v7: boolean): { date: string; time: string } {
  const now = new Date()
  const two = (n: number): string => String(n).padStart(2, '0')
  const month = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'][now.getMonth()]
  return {
    date: v7
      ? `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
      : `${month}/${two(now.getDate())}/${now.getFullYear()}`,
    time: `${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`
  }
}

export function createFakeHotspot(seed: FakeHotspotSeed = {}): FakeHotspot {
  let nextId = 1
  const withId = (row: Row): Row => ({ '.id': `*${(nextId++).toString(16).toUpperCase()}`, ...row })
  const tables: Record<string, Row[]> = {
    [PROFILES]: [{ name: 'default', 'shared-users': '1', default: 'true' }, ...(seed.profiles ?? [])].map(withId),
    [USERS]: (seed.users ?? []).map(withId),
    [SCHEDULERS]: (seed.schedulers ?? []).map(withId),
    [ACTIVE]: (seed.active ?? []).map(withId),
    [COOKIES]: (seed.cookies ?? []).map(withId),
    [HOSTS]: (seed.hosts ?? []).map(withId),
    [BINDINGS]: (seed.bindings ?? []).map(withId),
    [LEASES]: (seed.leases ?? []).map(withId),
    ...Object.fromEntries(
      (Object.keys(PPP) as (keyof FakePpp)[]).map((key) => [PPP[key], (seed.ppp?.[key] ?? []).map(withId)])
    ),
    [SCRIPTS]: (seed.scripts ?? []).map(withId)
  }
  const state = { clock: seed.clock }
  const { v7 } = seed

  function apply(command: string, params: Record<string, string>, query: string[]): Row[] {
    if (command === `${CLOCK}/print`) return [{ ...(state.clock ?? pcClock(v7 !== undefined)) }]
    if (command === DEVICE_MODE && v7) return [{ mode: v7.hotspot === 'yes' ? 'advanced' : 'home', ...v7 }]
    const cut = command.lastIndexOf('/')
    const table = tables[command.slice(0, cut)]
    const action = command.slice(cut + 1)
    if (!table) throw new AppError('ROUTER_TRAP', 'no such command')
    if (action === 'print') {
      return table.filter((row) => matches(row, query)).map((row) => ({ ...row }))
    }
    const { '.id': rowId, numbers, 'value-name': cleared, ...values } = params
    const id = rowId ?? numbers
    const taken =
      values['name'] !== undefined && table.some((row) => row['.id'] !== id && row['name'] === values['name'])
    if (taken && table === tables[USERS]) {
      throw new AppError('ROUTER_TRAP', 'failure: already have user with this name for this server')
    }
    if (taken) throw new AppError('ROUTER_TRAP', 'failure: item with such name already exists')
    if (action === 'add' && table === tables[USERS] && !tables[PROFILES]!.some((p) => p['name'] === values['profile'])) {
      throw new AppError('ROUTER_TRAP', 'input does not match any value of profile')
    }
    if (action === 'add') {
      // Comme un vrai routeur : acceptée, mais désactivée.
      const inactive = table === tables[SCHEDULERS] && v7?.scheduler === 'no'
      table.push(withId(inactive ? { ...values, disabled: 'true' } : values))
      return []
    }
    const index = table.findIndex((row) => row['.id'] === id)
    if (index < 0) throw new AppError('ROUTER_TRAP', 'no such item')
    if (action === 'set') table[index] = { ...table[index], ...values }
    else if (action === 'remove') table.splice(index, 1)
    else if (action === 'reset-counters') table[index] = { ...table[index], uptime: '0s', 'bytes-in': '0', 'bytes-out': '0' }
    else if (action === 'unset') delete table[index]![cleared ?? '']
    else if (action === 'make-static') table[index] = { ...table[index], dynamic: 'false' }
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
      if (rows.length === 0 && v7 && command.endsWith('/print')) return [['!empty'], ['!done']]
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
    cookies: tables[COOKIES]!,
    hosts: tables[HOSTS]!,
    bindings: tables[BINDINGS]!,
    leases: tables[LEASES]!,
    ppp: {
      secrets: tables[PPP.secrets]!,
      active: tables[PPP.active]!,
      profiles: tables[PPP.profiles]!,
      servers: tables[PPP.servers]!,
      pools: tables[PPP.pools]!
    },
    scripts: tables[SCRIPTS]!,
    get clock() {
      return state.clock
    },
    set clock(value) {
      state.clock = value
    },
    async run(command, params = {}, opts = {}) {
      const text = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))
      return apply(command, text, opts.query ?? [])
    },
    handlers: Object.fromEntries([
      ...Object.keys(tables).flatMap((path) =>
        ['print', 'add', 'set', 'unset', 'remove', 'reset-counters'].map((a) => [`${path}/${a}`, handler])
      ),
      [`${LEASES}/make-static`, handler],
      [`${CLOCK}/print`, handler],
      [DEVICE_MODE, handler]
    ])
  }
}
