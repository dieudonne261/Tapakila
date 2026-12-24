import { describe, expect, test } from 'vitest'
import type { ExpireMode, ProfileInput } from '../../shared/api'
import { ProfileInputSchema } from '../../shared/schemas'
import { buildMonitor, buildOnLogin, parseOnLogin } from './profile-script'
import { runScript, type Command } from './testing/routeros-script'

const day: ProfileInput = {
  name: '1-Jour',
  rateLimit: '1M/2M',
  sharedUsers: 1,
  expire: 'remove-record',
  validity: '1d',
  price: 1500,
  lockMac: false
}

interface Ticket {
  id: string
  name: string
  comment: string | null
  profile: string
  mac?: string
  limit?: string
}

/** Routeur minimal : horloge, tickets, connectés et ventes enregistrées. */
function router(date: string, time: string, tickets: Ticket[]) {
  const state = { tickets, sales: [] as Record<string, unknown>[], kicked: [] as string[], writes: 0 }
  const one = (id: unknown): Ticket => {
    const key = Array.isArray(id) ? id[0] : id
    const ticket = state.tickets.find((t) => t.id === key)
    if (!ticket) throw new Error('no such item')
    return ticket
  }
  const execute = ({ path, items, named }: Command) => {
    if (path === 'system clock get date') return date
    if (path === 'system clock get time') return time
    if (path === 'ip hotspot user find') {
      return state.tickets
        .filter((t) => (named['name'] === undefined || t.name === named['name']) && (named['profile'] === undefined || t.profile === named['profile']))
        .map((t) => t.id)
    }
    if (path === 'ip hotspot user get comment') return one(items[0]).comment
    if (path === 'ip hotspot user get name') return one(items[0]).name
    if (path === 'ip hotspot user get limit-uptime') return one(items[0]).limit ?? null
    if (path === 'ip hotspot user set') {
      state.writes += 1
      const ticket = one(items[0])
      if (named['comment'] !== undefined) ticket.comment = String(named['comment'])
      if (named['mac-address'] !== undefined) ticket.mac = String(named['mac-address'])
      if (named['limit-uptime'] !== undefined) ticket.limit = named['limit-uptime'] === '1s' ? '00:00:01' : '?'
      return null
    }
    if (path === 'ip hotspot user remove') {
      state.tickets = state.tickets.filter((t) => t !== one(items[0]))
      return null
    }
    if (path === 'ip hotspot active find') return [String(named['user'])]
    if (path === 'ip hotspot active remove') {
      state.kicked.push(...(items[0] as string[]))
      return null
    }
    if (path === 'system script add') {
      state.sales.push(named)
      return null
    }
    throw new Error('Commande inattendue : ' + path)
  }
  return {
    state,
    login(script: string, user = 'abc') {
      runScript(script, { user, address: '10.5.50.2', 'mac-address': 'AA:BB:CC:DD:EE:FF' }, execute)
    },
    tick(script: string) {
      runScript(script, {}, execute)
    }
  }
}

const ticket = (comment: string | null = 'vc-lot1', name = 'abc'): Ticket => ({ id: '*' + name, name, comment, profile: '1-Jour' })

describe('format des données', () => {
  test('lit les en-têtes de Mikhmon', () => {
    const modes: [string, ExpireMode][] = [['rem', 'remove'], ['remc', 'remove-record'], ['ntf', 'block'], ['ntfc', 'block-record']]
    for (const [code, expire] of modes) {
      expect(parseOnLogin(`:put (",${code},500,1d,600,,Enable,"); {:local x 1}`)).toEqual({
        origin: 'mikhmon', expire, price: 500, validity: '1d', secondPrice: '600', lockMac: true
      })
    }
    expect(parseOnLogin(':put (",,1000,,,noexp,Disable,")')).toEqual({
      origin: 'mikhmon', expire: 'none', price: 1000, validity: '', secondPrice: '0', lockMac: false
    })
  })

  test('script absent ou étranger : ni prix ni expiration', () => {
    expect(parseOnLogin('')).toMatchObject({ origin: 'none', price: null, expire: 'none' })
    expect(parseOnLogin(':log info "bonjour"')).toMatchObject({ origin: 'other', price: null })
  })

  test('ce que nous écrivons se relit, second prix compris', () => {
    for (const expire of ['none', 'remove', 'remove-record', 'block', 'block-record'] as const) {
      for (const lockMac of [true, false]) {
        expect(parseOnLogin(buildOnLogin({ ...day, expire, lockMac }, '900'))).toEqual({
          origin: 'tapakila', expire, price: 1500, validity: expire === 'none' ? '' : '1d', secondPrice: '900', lockMac
        })
      }
    }
  })
})

describe('première connexion', () => {
  const cases: [string, string, string, string, string][] = [
    ['jour suivant', 'dec/24/2026', '10:05:09', '1d', 'dec/25/2026 10:05:09'],
    ['minuit passé', 'mar/08/2026', '23:30:00', '1h', 'mar/09/2026 00:30:00'],
    ['fin d’année', 'dec/31/2026', '08:09:08', '1d', 'jan/01/2027 08:09:08'],
    ['29 février', 'feb/28/2028', '12:00:00', '1d', 'feb/29/2028 12:00:00'],
    ['février normal', 'feb/28/2027', '12:00:00', '1d', 'mar/01/2027 12:00:00'],
    ['un an', 'jan/15/2027', '00:00:00', '365d', 'jan/15/2028 00:00:00'],
    ['30 jours', 'aug/31/2026', '18:00:00', '30d', 'sep/30/2026 18:00:00'],
    ['RouterOS 7', '2026-09-30', '23:59:59', '1s', 'oct/01/2026 00:00:00']
  ]
  test.each(cases)('%s', (_name, date, time, validity, expected) => {
    const r = router(date, time, [ticket()])
    r.login(buildOnLogin({ ...day, validity }, '0'))
    expect(r.state.tickets[0]!.comment).toBe(expected)
  })

  test('même calcul que le calendrier pour chaque jour de quatre ans', () => {
    const names = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
    const write = (d: Date): string =>
      `${names[d.getUTCMonth()]}/${String(d.getUTCDate()).padStart(2, '0')}/${d.getUTCFullYear()}`
    const script = buildOnLogin({ ...day, expire: 'remove', validity: '45d' }, '0')
    for (let i = 0; i < 1461; i += 1) {
      const start = Date.UTC(2026, 0, 1) + i * 86_400_000
      const r = router(write(new Date(start)), '01:02:03', [ticket()])
      r.login(script)
      expect(r.state.tickets[0]!.comment).toBe(write(new Date(start + 45 * 86_400_000)) + ' 01:02:03')
    }
  })

  test('la vente est enregistrée au format de Mikhmon', () => {
    const r = router('dec/24/2026', '10:00:00', [ticket()])
    r.login(buildOnLogin(day, '0'))
    expect(r.state.sales).toEqual([
      {
        name: 'dec/24/2026-|-10:00:00-|-abc-|-1500-|-10.5.50.2-|-AA:BB:CC:DD:EE:FF-|-1d-|-1-Jour-|-vc-lot1',
        owner: 'dec2026',
        source: 'dec/24/2026',
        comment: 'mikhmon'
      }
    ])
  })

  test('une seule fois : la reconnexion ne prolonge pas et ne revend pas', () => {
    const r = router('dec/24/2026', '10:00:00', [ticket()])
    const script = buildOnLogin(day, '0')
    r.login(script)
    r.login(script)
    expect(r.state.sales).toHaveLength(1)
    expect(r.state.writes).toBe(1)
  })

  test('sans commentaire : compté ; autre commentaire (compte permanent) : laissé tel quel', () => {
    const r = router('dec/24/2026', '10:00:00', [ticket(null), ticket('Bureau', 'dede')])
    r.login(buildOnLogin(day, '0'))
    r.login(buildOnLogin(day, '0'), 'dede')
    expect(r.state.tickets.map((t) => t.comment)).toEqual(['dec/25/2026 10:00:00', 'Bureau'])
  })

  test('horloge perdue : le ticket attend la bonne date', () => {
    const r = router('jan/01/1970', '00:01:00', [ticket()])
    r.login(buildOnLogin(day, '0'))
    expect(r.state.tickets[0]!.comment).toBe('vc-lot1')
    expect(r.state.sales).toEqual([])
  })

  test('verrouillage sur le premier appareil, avec ou sans expiration', () => {
    for (const expire of ['remove', 'none'] as const) {
      const r = router('dec/24/2026', '10:00:00', [ticket()])
      r.login(buildOnLogin({ ...day, expire, lockMac: true }, '0'))
      expect(r.state.tickets[0]!.mac).toBe('AA:BB:CC:DD:EE:FF')
    }
  })
})

describe('surveillance', () => {
  const tickets = (): Ticket[] => [
    ticket('dec/24/2026 09:59:59', 'expire'),
    ticket('dec/24/2026 10:00:01', 'valide'),
    ticket('jan/01/2027 00:00:00', 'demain'),
    ticket('vc-lot1', 'neuf'),
    ticket('xyz/ab/cdef 10:00:00 x', 'bizarre'),
    { ...ticket('dec/01/2026 00:00:00', 'autre'), profile: '1-Heure' }
  ]

  test('supprime et déconnecte les seuls tickets expirés du profil', () => {
    const r = router('dec/24/2026', '10:00:00', tickets())
    r.tick(buildMonitor(day))
    expect(r.state.tickets.map((t) => t.name)).toEqual(['valide', 'demain', 'neuf', 'bizarre', 'autre'])
    expect(r.state.kicked).toEqual(['expire'])
  })

  test('bloque sans supprimer, et n’écrit qu’une fois', () => {
    const r = router('2026-12-24', '10:00:00', tickets())
    const script = buildMonitor({ ...day, expire: 'block' })
    r.tick(script)
    r.tick(script)
    expect(r.state.tickets.filter((t) => t.limit === '00:00:01').map((t) => t.name)).toEqual(['expire'])
    expect(r.state.writes).toBe(1)
  })

  test('horloge perdue : rien n’expire', () => {
    const r = router('jan/02/1970', '10:00:00', tickets())
    r.tick(buildMonitor(day))
    expect(r.state.tickets).toHaveLength(6)
  })
})

describe('ProfileInputSchema', () => {
  const ok = (patch: Partial<ProfileInput>): boolean => ProfileInputSchema.safeParse({ ...day, ...patch }).success
  test('refuse ce qui casserait un script', () => {
    for (const name of ['', 'a"b', 'a$b', 'a\\b', 'a,b', 'a\nb', 'été', 'x'.repeat(41)]) expect(ok({ name })).toBe(false)
    expect(ok({ name: 'Ticket 1.5_h-A' })).toBe(true)
  })
  test('validité obligatoire avec une expiration', () => {
    expect(ok({ validity: '' })).toBe(false)
    expect(ok({ validity: '1d"' })).toBe(false)
    expect(ok({ validity: '3651d' })).toBe(false)
    expect(ok({ validity: '', expire: 'none' })).toBe(true)
  })
  test('débit simple, avancé ou absent', () => {
    for (const rateLimit of ['', '512k/2M', '1M/2M 2M/4M 1M/2M 10/10 8']) expect(ok({ rateLimit })).toBe(true)
    for (const rateLimit of ['2M', 'vite', '1M/2M;']) expect(ok({ rateLimit })).toBe(false)
  })
})
