import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ProfileView, RouterStatus, SalesQuery } from '../../shared/api'
import { AuditService } from '../audit/audit-service'
import type { DB } from '../db/database'
import { AppError } from '../errors'
import { nullLogger } from '../logger'
import type { PrintEngine } from '../print/print-service'
import type { Params, RunOptions } from '../routeros/client'
import { createFakeHotspot, type FakeHotspot } from '../routeros/testing/fake-hotspot'
import { RouterRepository } from '../routers/router-repository'
import { migratedDb } from '../testing/db'
import { TicketRepository } from '../tickets/ticket-repository'
import { readSales } from './sale-record'
import { SalesRepository } from './sales-repository'
import { SalesService } from './sales-service'
import { SalesSync } from './sales-sync'

let db: DB
let routers: RouterRepository
let tickets: TicketRepository
let hotspot: FakeHotspot
let queries: string[][]
let offline: boolean
let sync: SalesSync
let service: SalesService
let follow: (status: RouterStatus) => void
let changed: ReturnType<typeof vi.fn<() => void>>
let profiles: Partial<ProfileView>[]
let engine: { logoUrl: string; toPdf: ReturnType<typeof vi.fn<PrintEngine['toPdf']>>; save: ReturnType<typeof vi.fn<PrintEngine['save']>> }

const NOW = new Date(2026, 11, 24, 15, 0, 0)
const newRouter = (name: string, currency = 'Ar') => ({
  name, host: '10.0.0.1', port: 8728, useTls: false, username: 'a', passwordEnc: Buffer.from('x'), hotspotName: '', currency
})
/** Enregistrement écrit par le routeur à la première connexion. */
const sale = (date: string, time: string, code: string, price = 1500, profile = '1-Jour', note = 'vc-1') => ({
  '.id': `*${Math.random().toString(16).slice(2, 8)}`,
  name: `${date}-|-${time}-|-${code}-|-${price}-|-10.5.50.2-|-A4:5E:60:00:00:01-|-1d-|-${profile}-|-${note}`,
  source: date,
  comment: 'mikhmon'
})
const online = (id = 1): RouterStatus => ({ id, state: 'online' }) as RouterStatus
const query = (patch: Partial<SalesQuery> = {}): SalesQuery => ({
  kind: 'day', day: '2026-12-24', routerId: null, currency: null, ...patch
})
const settle = () => vi.advanceTimersByTimeAsync(0)
const minutes = (n: number) => vi.advanceTimersByTimeAsync(n * 60_000)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  db = migratedDb()
  routers = new RouterRepository(db)
  routers.insert(newRouter('Cyber 1'))
  tickets = new TicketRepository(db)
  hotspot = createFakeHotspot({ clock: { date: 'dec/24/2026', time: '15:00:00' } })
  queries = []
  offline = false
  profiles = []
  changed = vi.fn<() => void>()
  engine = {
    logoUrl: 'tapakila-doc://doc/logo.png',
    toPdf: vi.fn<PrintEngine['toPdf']>(async () => new Uint8Array([1])),
    save: vi.fn<PrintEngine['save']>(async () => true)
  }
  const repo = new SalesRepository(db)
  const access = {
    list: () => routers.list(),
    statuses: () => routers.list().map((r) => online(r.id)),
    connection: () => ({
      run: async (command: string, params?: Params, opts?: RunOptions) => {
        if (offline) throw new AppError('ROUTER_OFFLINE')
        if (command === '/system/script/print') queries.push(opts?.query ?? [])
        return hotspot.run(command, params, opts)
      }
    }),
    on: (_event: 'status', listener: (status: RouterStatus) => void) => (follow = listener)
  }
  sync = new SalesSync({ repo, routers: access, batches: tickets, logger: nullLogger })
  sync.on('changed', changed)
  service = new SalesService({
    repo, sync, routers: access, audit: new AuditService(db), changed, engine,
    settings: { get: () => ({ businessName: 'Dede <Services>' }) },
    profiles: { list: async () => profiles as ProfileView[] }
  })
})

afterEach(async () => {
  await sync.stop()
  vi.useRealTimers()
})

test('ventes copiées à la connexion, jamais deux fois, routeur intact', async () => {
  hotspot.scripts.push(sale('dec/24/2026', '10:00:00', 'a'), sale('dec/23/2026', '18:00:00', 'b', 500, '1-Heure'))
  hotspot.scripts.push({ '.id': '*1', name: 'sauvegarde', comment: '' }, { '.id': '*2', name: 'abîmé', comment: 'mikhmon' })
  sync.start()
  await settle()
  await minutes(3)
  expect(service.report(query())).toMatchObject({
    total: { count: 1, amount: 1500 }, previous: { count: 0, amount: 0 }, salesTotal: 1, currency: 'Ar'
  })
  expect(service.report(query({ kind: 'month' })).total).toEqual({ count: 2, amount: 2000 })
  expect(changed).toHaveBeenCalledTimes(1)
  expect(hotspot.scripts).toHaveLength(4)
})

test('chaque minute, seulement le jour et la veille ; tout, une fois par heure', async () => {
  sync.start()
  await settle()
  hotspot.scripts.push(sale('dec/24/2026', '15:00:30', 'neuf'), sale('nov/02/2026', '08:00:00', 'ancien'))
  await minutes(1)
  expect(queries.map((q) => q.length)).toEqual([1, 8])
  expect(service.report(query()).sales.map((s) => s.code)).toEqual(['neuf'])
  expect(service.report(query({ kind: 'month', day: '2026-11-01' })).total.count).toBe(0)
  await minutes(60)
  expect(queries.filter((q) => q.length === 1)).toHaveLength(2)
  expect(service.report(query({ kind: 'month', day: '2026-11-01' })).total.count).toBe(1)
})

test('vente juste avant minuit, lue après : présente, au bon jour', async () => {
  sync.start()
  await settle()
  hotspot.scripts.push(sale('dec/24/2026', '23:59:50', 'nuit'))
  hotspot.clock = { date: 'dec/25/2026', time: '00:00:20' }
  await minutes(1)
  expect(service.report(query()).sales).toMatchObject([{ code: 'nuit', soldAt: '2026-12-24T23:59:50' }])
})

test('relecture demandée : la vente est là quand elle se termine', async () => {
  sync.start()
  await settle()
  hotspot.scripts.push(sale('dec/24/2026', '14:59:58', 'derniere'))
  await sync.refresh()
  expect(service.report(query()).sales.map((s) => s.code)).toEqual(['derniere'])
  offline = true
  await expect(sync.refresh()).resolves.toBeUndefined()
})

test('RouterOS 7 : dates écrites autrement', async () => {
  hotspot.clock = { date: '2026-12-24', time: '15:00:00' }
  sync.start()
  await settle()
  hotspot.scripts.push(sale('2026-12-24', '14:00:00', 'v7'))
  await minutes(1)
  expect(service.report(query()).total.count).toBe(1)
})

test('prix imprimé sur le ticket, même si le profil a changé de prix', async () => {
  tickets.insertBatch(
    {
      routerId: 1, routerName: 'Cyber 1', profile: '1-Jour', price: 1500, currency: 'Ar', validity: '1d', mode: 'code',
      prefix: '', kind: 'mixed', length: 6, note: '', comment: 'vc-9', timeLimit: '', dataLimit: null, createdAt: 'x'
    },
    [{ code: 'imprime', password: 'imprime' }]
  )
  hotspot.scripts.push(sale('dec/24/2026', '10:00:00', 'imprime', 2000), sale('dec/24/2026', '10:01:00', 'mikhmon', 2000))
  sync.start()
  await settle()
  expect(service.report(query()).sales.map((s) => [s.code, s.price])).toEqual([['mikhmon', 2000], ['imprime', 1500]])
})

test('routeur supprimé puis rajouté : une seule fois, rattaché au nouveau', async () => {
  hotspot.scripts.push(sale('dec/24/2026', '10:00:00', 'a'))
  sync.start()
  await settle()
  routers.delete(1)
  expect(service.report(query()).byRouter).toMatchObject([{ name: 'Cyber 1 (supprimé)', count: 1 }])
  // Plus aucune lecture d'un routeur supprimé.
  const before = queries.length
  await minutes(3)
  expect(queries).toHaveLength(before)
  // SQLite redonne le numéro de l'ancien routeur.
  const id = routers.insert(newRouter('Cyber neuf'))
  expect(id).toBe(1)
  follow({ ...online(id), state: 'connecting' })
  follow(online(id))
  await settle()
  expect(service.report(query()).total.count).toBe(1)
  expect(service.report(query({ routerId: id })).byRouter).toMatchObject([{ name: 'Cyber neuf', count: 1 }])
})

test('horloge perdue : date de la vente voisine, ligne signalée', () => {
  const names = [
    sale('jan/02/1970', '00:10:00', 'z'), sale('dec/20/2026', '10:00:00', 'a'), sale('jan/02/1970', '00:03:00', 'b'),
    sale('dec/22/2026', '09:00:00', 'c'), sale('dec/30/2030', '09:00:00', 'd')
  ].map((s) => s.name)
  const { sales, ignored } = readSales([...names, 'illisible'], '2026-12-24T15:00:00')
  expect(sales.map((s) => [s.code, s.soldAt.slice(0, 10), s.clockLost])).toEqual([
    ['z', '2026-12-20', true], ['a', '2026-12-20', false], ['b', '2026-12-20', true], ['c', '2026-12-22', false],
    ['d', '2026-12-22', true]
  ])
  expect(ignored).toBe(1)
  expect(readSales([names[0]!], '2026-12-24T15:00:00').sales[0]!.soldAt).toBe('2026-12-24T15:00:00')
})

test('rapport : comparaison au même moment, totaux, filtre par routeur', async () => {
  hotspot.scripts.push(
    sale('dec/24/2026', '09:15:00', 'a'), sale('dec/24/2026', '09:45:00', 'b', 500, '1-Heure'),
    sale('dec/23/2026', '14:59:59', 'c', 1000), sale('dec/23/2026', '20:00:00', 'd', 9000)
  )
  sync.start()
  await settle()
  const report = service.report(query())
  expect(report.previous).toEqual({ count: 1, amount: 1000 })
  expect(report.buckets).toHaveLength(24)
  expect(report.buckets[9]).toEqual({ name: '09', count: 2, amount: 2000 })
  expect(report.byProfile.map((p) => [p.name, p.amount])).toEqual([['1-Jour', 1500], ['1-Heure', 500]])
  expect(report.lastReadAt).toBe(NOW.toISOString())
  expect(service.report(query({ routerId: 99 })).total.count).toBe(0)
  expect(service.report(query({ day: '2026-12-23' })).total.amount).toBe(10_000)
})

test('annuler : motif gardé, vente visible mais plus comptée', async () => {
  hotspot.scripts.push(sale('dec/24/2026', '10:00:00', 'a'), sale('dec/24/2026', '11:00:00', 'b'))
  sync.start()
  await settle()
  const { id } = service.report(query()).sales[0]!
  service.cancel({ id, reason: 'ticket réinitialisé' })
  const report = service.report(query())
  expect(report.total).toEqual({ count: 1, amount: 1500 })
  expect(report.sales[0]).toMatchObject({ code: 'b', cancelReason: 'ticket réinitialisé' })
  expect(new AuditService(db).recent(1)[0]).toMatchObject({ action: 'sale.cancel', detail: expect.stringContaining('b, ') })
  expect(() => service.cancel({ id, reason: 'encore' })).toThrow(expect.objectContaining({ code: 'NOT_FOUND' }))
  // La lecture suivante ne la fait pas revenir.
  await minutes(61)
  expect(service.report(query()).total.count).toBe(1)
})

test('exports : toutes les ventes, noms de fichier clairs, textes protégés', async () => {
  hotspot.scripts.push(...Array.from({ length: 250 }, (_, i) => sale('dec/24/2026', '10:00:00', `=c${i}`, 100, '<b>')))
  sync.start()
  await settle()
  expect(service.report(query()).sales).toHaveLength(200)
  service.cancel({ id: service.report(query()).sales[0]!.id, reason: 'doublon' })
  await service.export({ query: query(), format: 'pdf' })
  const [html, opts] = engine.toPdf.mock.calls[0]!
  expect(html.split('&lt;b&gt;').length - 1).toBe(251)
  expect(html).toContain('annulée : doublon')
  expect(html).toContain('Dede &lt;Services&gt;')
  expect(opts.footer).toContain('24 décembre 2026')
  await service.export({ query: query({ kind: 'month' }), format: 'pdf' })
  expect(engine.toPdf.mock.calls[1]![0]).not.toContain('=c12<')
  expect(await service.export({ query: query({ kind: 'week' }), format: 'xlsx' })).toBe(true)
  expect(engine.save.mock.calls.map((c) => c[1])).toEqual([
    'Ventes, 24 décembre 2026.pdf', 'Ventes, décembre 2026.pdf', 'Ventes, semaine du 21 décembre 2026.xlsx'
  ])
})

test('devises différentes : jamais additionnées', () => {
  const euro = routers.insert(newRouter('Autre', '€'))
  const repo = new SalesRepository(db)
  const add = (id: number, name: string, currency: string, codes: string[]) =>
    repo.add(
      { id, name },
      readSales(codes.map((c) => sale('dec/24/2026', '10:00:00', c, 5).name), '2026-12-24T15:00:00').sales,
      'x',
      (s) => ({ ...s, currency })
    )
  add(1, 'Cyber 1', 'Ar', ['a', 'b'])
  add(euro, 'Autre', '€', ['c'])
  expect(service.report(query())).toMatchObject({ currency: 'Ar', currencies: ['Ar', '€'], total: { count: 2, amount: 10 } })
  expect(service.report(query({ currency: '€' })).total).toEqual({ count: 1, amount: 5 })
})

test('profils payants sans enregistrement des ventes signalés', async () => {
  profiles = [
    { name: 'ok', price: 500, expire: 'remove-record' }, { name: 'muet', price: 500, expire: 'remove' },
    { name: 'sans fin', price: 100, expire: 'none' }, { name: 'gratuit', price: 0, expire: 'none' }, { name: 'x', price: null, expire: 'none' }
  ]
  expect((await service.silentProfiles()).map((p) => p.profile)).toEqual(['muet', 'sans fin'])
})

test('coupure pendant la lecture : reprise complète à la reconnexion ; fermeture sans écriture tardive', async () => {
  offline = true
  sync.start()
  await settle()
  follow({ ...online(), state: 'offline' })
  offline = false
  hotspot.scripts.push(sale('nov/02/2026', '08:00:00', 'ancien'))
  follow(online())
  await settle()
  expect(service.report(query({ kind: 'month', day: '2026-11-02' })).total.count).toBe(1)
  hotspot.scripts.push(sale('dec/24/2026', '15:00:10', 'tard'))
  await sync.stop()
  await minutes(2)
  expect(service.report(query()).total.count).toBe(0)
})

test('un an de ventes : rapport mensuel en moins d’une seconde', () => {
  vi.useRealTimers()
  const insert = db.prepare(
    `insert into sales(router_id, router_name, record, sold_at, code, profile, price, currency, read_at)
     values (1, 'Cyber 1', ?, ?, 'c', ?, 500, 'Ar', 'x')`
  )
  db.transaction(() => {
    for (let i = 0; i < 100_000; i++) {
      insert.run(`r${i}`, new Date(Date.UTC(2026, 0, 1) + i * 315_000).toISOString().slice(0, 19), `p${i % 8}`)
    }
  })()
  const start = performance.now()
  expect(service.report(query({ kind: 'month', day: '2026-11-02' })).total.count).toBeGreaterThan(8000)
  expect(performance.now() - start).toBeLessThan(1000)
}, 20_000)
