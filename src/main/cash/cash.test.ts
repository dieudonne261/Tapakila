import { beforeEach, expect, test, vi } from 'vitest'
import { AuditService } from '../audit/audit-service'
import type { DB } from '../db/database'
import type { PrintEngine } from '../print/print-service'
import { RouterRepository } from '../routers/router-repository'
import { SalesRepository } from '../sales/sales-repository'
import { migratedDb } from '../testing/db'
import { CashRepository } from './cash-repository'
import { CashService } from './cash-service'

let db: DB
let routers: RouterRepository
let sales: SalesRepository
let cash: CashService
let now: Date
let currency: string
let refresh: ReturnType<typeof vi.fn<() => Promise<void>>>
let engine: { [K in 'toPdf' | 'print' | 'save']: ReturnType<typeof vi.fn<PrintEngine[K]>> } & { logoUrl: string | null }

const at = (time: string, day = 24) => {
  const [h = 0, m = 0, s = 0] = time.split(':').map(Number)
  return new Date(2026, 11, day, h, m, s)
}
const addRouter = (name: string, currency = 'Ar', created = at('08:00', 1)): number => {
  const id = routers.insert({
    name, host: '10.0.0.1', port: 8728, useTls: false, username: 'a', passwordEnc: Buffer.from('x'), hotspotName: '', currency
  })
  db.prepare('update routers set created_at = ? where id = ?').run(created.toISOString(), id)
  return id
}
/** Vente lue maintenant, faite à `soldAt` (heure du routeur). */
const sell = (code: string, soldAt: string, price = 1500, routerId = 1, currency = 'Ar') =>
  sales.add(
    { id: routerId, name: 'r' },
    [{ record: `${code}${soldAt}`, soldAt, clockLost: false, code, profile: '1-Jour', price, note: '' }],
    now.toISOString(),
    (s) => ({ ...s, currency })
  )
const code = (name: string) => expect.objectContaining({ code: name })
const expected = () => cash.state().session!.expected
const close = (counted: number, patch: { unused?: number; comment?: string } = {}) =>
  cash.close({ counted, unused: 0, comment: '', expected: expected(), ...patch })

beforeEach(() => {
  db = migratedDb()
  now = at('07:42')
  currency = 'Ar'
  routers = new RouterRepository(db)
  sales = new SalesRepository(db)
  addRouter('Cyber 1')
  refresh = vi.fn<() => Promise<void>>(async () => undefined)
  engine = {
    logoUrl: 'tapakila-doc://doc/logo.png',
    toPdf: vi.fn<PrintEngine['toPdf']>(async () => new Uint8Array([1])),
    print: vi.fn<PrintEngine['print']>(async () => true),
    save: vi.fn<PrintEngine['save']>(async () => true)
  }
  cash = new CashService({
    repo: new CashRepository(db),
    sync: { refresh },
    settings: { get: () => ({ businessName: 'Dede <Services>', currency }) },
    engine,
    audit: new AuditService(db),
    now: () => now
  })
})

test('journée simple : fond, ventes, entrées, sorties, clôture juste', () => {
  expect(cash.state()).toMatchObject({ session: null, previous: null, routers: [{ name: 'Cyber 1', inCash: true }] })
  cash.open({ float: 20_000 })
  now = at('10:00')
  sell('a', '2026-12-24T09:59:00')
  sell('b', '2026-12-24T09:59:30', 500)
  cash.move({ kind: 'in', amount: 3000, reason: 'Photocopies' })
  cash.move({ kind: 'out', amount: 5000, reason: 'Papier A4' })
  expect(cash.state().session).toMatchObject({
    float: 20_000, sales: { count: 2, amount: 2000 }, late: { count: 0, amount: 0 }, entries: 3000, exits: 5000,
    carried: 0, expected: 20_000, movements: [{ reason: 'Papier A4' }, { reason: 'Photocopies' }]
  })
  now = at('19:00')
  expect(close(20_000)).toMatchObject({ expected: 20_000, counted: 20_000, gap: 0, closedAt: now.toISOString() })
  expect(cash.state()).toMatchObject({ session: null, previous: { counted: 20_000, sales: { count: 2 } } })
})

test('une seule caisse à la fois ; rien sans caisse ouverte', () => {
  expect(() => cash.move({ kind: 'in', amount: 1, reason: 'abc' })).toThrow(code('CASH_CLOSED'))
  expect(() => cash.close({ counted: 0, unused: 0, comment: '', expected: 0 })).toThrow(code('CASH_CLOSED'))
  cash.open({ float: 0 })
  expect(() => cash.open({ float: 0 })).toThrow(code('CASH_OPEN'))
})

test('écart : commentaire obligatoire, noté dans le journal', () => {
  cash.open({ float: 10_000 })
  expect(() => close(9000)).toThrow(expect.objectContaining({ code: 'INVALID_INPUT', detail: 'comment' }))
  expect(cash.state().session).not.toBeNull()
  expect(close(9000, { comment: 'erreur de monnaie' })).toMatchObject({ gap: -1000, comment: 'erreur de monnaie' })
  const [entry] = new AuditService(db).recent(1)
  expect(entry).toMatchObject({ action: 'cash.close' })
  expect(entry!.detail).toMatch(/1.000 Ar.*erreur de monnaie/)
})

test('historique de Mikhmon : jamais dans la caisse, même lu après l’ouverture', () => {
  sell('avant', '2026-12-24T07:00:00')
  cash.open({ float: 0 })
  now = at('08:00')
  sell('ancien', '2026-11-02T10:00:00')
  sell('neuf', '2026-12-24T07:50:00')
  expect(cash.state().session!.sales).toEqual({ count: 1, amount: 1500 })
  // Routeur ajouté en cours de caisse, avec son propre historique.
  const id = addRouter('Zone 2', 'Ar', at('09:00'))
  now = at('09:01')
  sell('histoire', '2026-12-24T08:30:00', 1500, id)
  sell('zone', '2026-12-24T09:00:30', 1500, id)
  expect(cash.state().session!.sales.count).toBe(2)
})

test('vente entre deux caisses : dans la suivante ; vente lue en retard : signalée', () => {
  cash.open({ float: 0 })
  now = at('19:00')
  close(0)
  now = at('07:30', 25)
  sell('nuit', '2026-12-24T22:00:00')
  cash.open({ float: 0 })
  sell('retard', '2026-12-24T18:00:00', 500)
  expect(cash.state().session).toMatchObject({ sales: { count: 2, amount: 2000 }, late: { count: 1, amount: 500 } })
  expect(close(2000).late).toEqual({ count: 1, amount: 500 })
})

test('tickets payés pas encore utilisés : ajoutés ce soir, retirés demain', () => {
  cash.open({ float: 0 })
  expect(close(1500, { unused: 1500 })).toMatchObject({ expected: 1500, unused: 1500, gap: 0 })
  now = at('08:00', 25)
  cash.open({ float: 1500 })
  sell('a', '2026-12-25T08:00:00')
  expect(cash.state().session).toMatchObject({ carried: 1500, expected: 1500 })
})

test('vente annulée : retirée d’une caisse ouverte, sans effet sur une caisse clôturée', () => {
  cash.open({ float: 0 })
  now = at('10:00')
  sell('a', '2026-12-24T09:00:00')
  sell('b', '2026-12-24T09:30:00')
  sales.cancel(1, 'doublon', 'x')
  expect(expected()).toBe(1500)
  close(1500)
  sales.cancel(2, 'doublon', 'x')
  expect(cash.state().previous).toMatchObject({ expected: 1500, gap: 0, sales: { count: 1 } })
})

test('vente arrivée pendant la saisie : clôture refusée', () => {
  cash.open({ float: 0 })
  const seen = expected()
  now = at('10:00')
  sell('a', '2026-12-24T09:59:00')
  expect(() => cash.close({ counted: 0, unused: 0, comment: '', expected: seen })).toThrow(code('CASH_CHANGED'))
  expect(cash.state().session).not.toBeNull()
})

test('seuls les routeurs cochés, seulement dans la devise de la caisse', () => {
  const zone = addRouter('Zone 2')
  const euro = addRouter('Euro', '€')
  cash.open({ float: 0 })
  now = at('10:00')
  sell('a', '2026-12-24T09:00:00')
  sell('b', '2026-12-24T09:00:00', 700, zone)
  sell('c', '2026-12-24T09:00:00', 5, euro, '€')
  expect(expected()).toBe(2200)
  cash.setRouters({ ids: [1] })
  expect(expected()).toBe(1500)
  expect(cash.state().routers.map((r) => [r.name, r.inCash])).toEqual([['Cyber 1', true], ['Euro', false], ['Zone 2', false]])
  close(1500)
  // Recoché plus tard : ses ventes de la caisse clôturée ne reviennent pas.
  cash.setRouters({ ids: [1, zone] })
  cash.open({ float: 0 })
  expect(expected()).toBe(0)
})

test('devise changée entre deux caisses : chacune garde la sienne, rien ne passe de l’une à l’autre', () => {
  const euro = addRouter('Euro', '€')
  cash.open({ float: 1000 })
  now = at('10:00')
  sell('a', '2026-12-24T09:00:00', 1500)
  sell('b', '2026-12-24T09:00:00', 2.5, euro, '€')
  close(3900, { unused: 1500, comment: 'manque' })
  currency = '€'
  now = at('11:00')
  expect(cash.state()).toMatchObject({ currency: '€', session: null, previous: { currency: 'Ar' } })
  cash.open({ float: 10 })
  sell('c', '2026-12-24T10:30:00', 0.1, euro, '€')
  sell('d', '2026-12-24T10:40:00', 0.2, euro, '€')
  sell('e', '2026-12-24T10:45:00', 1500)
  // Les 1 500 Ar de tickets payés d'avance ne deviennent pas 1 500 €.
  expect(cash.state().session).toMatchObject({ currency: '€', carried: 0, sales: { count: 2, amount: 0.3 }, expected: 10.3 })
  expect([cash.accepts(1), cash.accepts(euro)]).toEqual([false, true])
  // Réglage changé sous une caisse ouverte : elle garde sa devise.
  currency = 'Ar'
  expect(cash.state().currency).toBe('€')
  close(10.8, { comment: 'pièce trouvée' })
  expect(cash.history({ day: '2026-12-24' }).totals).toEqual([
    { currency: '€', missing: 0, extra: 0.5 }, { currency: 'Ar', missing: -100, extra: 0 }
  ])
  expect(new AuditService(db).recent(1)[0]!.detail).toContain('10,80 €')
})

test('routeur supprimé puis rajouté dans la journée : ses ventes restent', () => {
  cash.open({ float: 0 })
  now = at('10:00')
  sell('a', '2026-12-24T09:00:00')
  routers.delete(1)
  expect(expected()).toBe(1500)
  now = at('11:00')
  addRouter('Cyber neuf', 'Ar', now)
  sell('a', '2026-12-24T09:00:00')
  expect(cash.state().session!.sales).toEqual({ count: 1, amount: 1500 })
})

test('mouvement supprimé : seulement dans la caisse ouverte, noté dans le journal', () => {
  cash.open({ float: 0 })
  cash.move({ kind: 'in', amount: 3000, reason: 'Photocopies' })
  const { id } = cash.state().session!.movements[0]!
  cash.removeMovement({ id })
  expect(expected()).toBe(0)
  expect(new AuditService(db).recent(1)[0]).toMatchObject({ action: 'cash.movement-remove', detail: expect.stringContaining('Photocopies') })
  cash.move({ kind: 'in', amount: 3000, reason: 'Photocopies' })
  const kept = cash.state().session!.movements[0]!.id
  close(3000)
  cash.open({ float: 0 })
  expect(() => cash.removeMovement({ id: kept })).toThrow(code('NOT_FOUND'))
})

test('historique du mois : manques et surplus séparés, heure du PC', () => {
  const session = (day: number, counted: number): void => {
    now = at('08:00', day)
    cash.open({ float: 1000 })
    now = at('23:59:59', day)
    close(counted, { comment: 'essai' })
  }
  session(24, 900)
  session(31, 1300)
  now = new Date(2027, 0, 1, 0, 0, 1)
  cash.open({ float: 1000 })
  close(1000)
  const december = cash.history({ day: '2026-12-10' })
  expect(december.closings.map((c) => c.gap)).toEqual([300, -100])
  expect(december.totals).toEqual([{ currency: 'Ar', missing: -100, extra: 300 }])
  expect(cash.history({ day: '2027-01-15' }).closings).toHaveLength(1)
})

test('impression : clôture avec ses mouvements, mois, textes protégés', async () => {
  cash.open({ float: 1000 })
  cash.move({ kind: 'out', amount: 200, reason: '<b>stylo' })
  now = at('19:05')
  const { id } = close(700, { comment: 'il manque <100>' })
  expect(await cash.print({ target: { id }, output: 'printer' })).toBe(true)
  const [html, opts] = engine.toPdf.mock.calls[0]!
  expect(html).toContain('&lt;b&gt;stylo')
  expect(html).toContain('il manque &lt;100&gt;')
  expect(html).toContain('Dede &lt;Services&gt;')
  expect(html).toContain('Manque')
  expect(opts.footer).toContain('Dede <Services>')
  expect(engine.save).not.toHaveBeenCalled()
  await cash.print({ target: { day: '2026-12-01' }, output: 'pdf' })
  await cash.print({ target: { id }, output: 'pdf' })
  expect(engine.save.mock.calls.map((c) => c[1])).toEqual(['Caisse, décembre 2026.pdf', 'Clôture de caisse, 24-12-2026 19 h 05.pdf'])
  await expect(cash.print({ target: { id: 99 }, output: 'pdf' })).rejects.toThrow(code('NOT_FOUND'))
  expect(html).toContain('<img src="tapakila-doc:')
  engine.logoUrl = null
  await cash.print({ target: { id }, output: 'printer' })
  expect(engine.toPdf.mock.calls.at(-1)![0]).not.toContain('<img')
})

test('relecture des routeurs : ne bloque jamais la clôture plus de 8 secondes', async () => {
  vi.useFakeTimers()
  try {
    refresh.mockReturnValue(new Promise(() => undefined))
    let done = false
    void cash.refresh().then(() => (done = true))
    await vi.advanceTimersByTimeAsync(7900)
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(200)
    expect(done).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})
