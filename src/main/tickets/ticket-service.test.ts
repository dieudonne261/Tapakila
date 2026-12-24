import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { BatchView, TicketBatchInput } from '../../shared/api'
import { TicketBatchSchema } from '../../shared/schemas'
import { CODE_CHARS, minLength } from '../../shared/ticket-codes'
import { AuditService } from '../audit/audit-service'
import { migrate, openDatabase, type DB } from '../db/database'
import { MIGRATIONS } from '../db/migrations'
import { AppError } from '../errors'
import { nullLogger } from '../logger'
import { ProfileService } from '../profiles/profile-service'
import type { Params, Row, RunOptions } from '../routeros/client'
import { openSession } from '../routeros/client'
import { createFakeHotspot, type FakeHotspot } from '../routeros/testing/fake-hotspot'
import { startFakeRouter } from '../routeros/testing/fake-router'
import { RouterRepository } from '../routers/router-repository'
import { migratedDb, tempDir } from '../testing/db'
import { TicketRepository } from './ticket-repository'
import { TicketService } from './ticket-service'

type Send = (command: string, params?: Params, opts?: RunOptions) => Promise<Row[]>

let db: DB
let hotspot: FakeHotspot
let repo: TicketRepository
let audit: AuditService
let svc: TicketService
let intercept: (command: string, params: Params, next: () => Promise<Row[]>) => Promise<Row[]>

const input = (patch: Partial<TicketBatchInput> = {}): TicketBatchInput => ({
  routerId: 1,
  profile: '1-Jour',
  quantity: 50,
  mode: 'code',
  kind: 'mixed',
  length: 6,
  prefix: '',
  note: 'cafe',
  timeLimit: '',
  dataLimit: null,
  ...patch
})

function service(run: Send): TicketService {
  const routers = { list: () => [{ id: 1, name: 'Cyber 1', currency: 'Ar' }], connection: () => ({ run }) }
  return new TicketService({
    repo,
    routers,
    audit,
    logger: nullLogger,
    profiles: new ProfileService({ routers, audit }),
    now: () => new Date(2026, 11, 24, 10, 0, 0)
  })
}

const router = (name: string) => ({
  name, host: '10.0.0.1', port: 8728, useTls: false, username: 'admin', passwordEnc: Buffer.from('x'), hotspotName: '', currency: 'Ar'
})

beforeEach(() => {
  db = migratedDb()
  new RouterRepository(db).insert(router('Cyber 1'))
  repo = new TicketRepository(db)
  audit = new AuditService(db)
  hotspot = createFakeHotspot({
    profiles: [
      { name: '1-Jour', 'on-login': ':put (",remc,1500,1d,0,,Disable,");' },
      { name: 'Casse', 'on-login': ':put (",rem,500,1h,0,,Disable,");' },
      { name: 'Bureau' }
    ],
    schedulers: [{ name: '1-Jour', comment: 'Monitor Profile 1-Jour' }]
  })
  intercept = (_c, _p, next) => next()
  svc = service((command, params = {}, opts) => intercept(command, params, () => hotspot.run(command, params, opts)))
})

afterEach(() => svc.stop())

const batchOf = (id: number): BatchView => svc.batches(1).find((b) => b.id === id)!
const codesOf = (id: number, state = 'created'): string[] =>
  svc.tickets(id).filter((t) => t.state === state).map((t) => t.code).sort()
const onRouter = (): string[] => hotspot.users.map((u) => u['name']!).sort()
/** Le routeur coupe après `n` tickets ; `received` : la commande est passée mais la réponse est perdue. */
function cutAfter(n: number, received: boolean): void {
  let left = n
  intercept = async (command, _p, next) => {
    if (command !== '/ip/hotspot/user/add') return next()
    if (left-- > 0) return next()
    if (received) await next()
    throw new AppError('ROUTER_TIMEOUT')
  }
}

test('un lot complet : prix copié, codes et commentaire au format de Mikhmon', async () => {
  const batch = await svc.create(input({ prefix: 'dd', timeLimit: '2h', dataLimit: 1048576 }))
  expect(batch).toMatchObject({ quantity: 50, created: 0, activity: 'sending', price: 1500, currency: 'Ar', validity: '1d' })
  await svc.idle()
  expect(batchOf(batch.id)).toMatchObject({ created: 50, failed: 0, activity: null, lastError: null })
  expect(onRouter()).toEqual(codesOf(batch.id))
  const user = hotspot.users[0]!
  expect(user).toMatchObject({ profile: '1-Jour', 'limit-uptime': '2h', 'limit-bytes-total': '1048576' })
  expect(user['name']).toMatch(/^dd[a-hjkmnp-z2-9]{6}$/)
  expect(user['password']).toBe(user['name'])
  expect(user['comment']).toMatch(/^vc-[1-9]\d\d-12\.24\.26-cafe$/)
  expect(audit.recent(1)[0]).toMatchObject({ action: 'tickets.create', detail: '50 × 1-Jour (Cyber 1)' })
})

test('utilisateur et mot de passe : différents, commentaire « up »', async () => {
  const { id } = await svc.create(input({ mode: 'pair', kind: 'digits', quantity: 5 }))
  await svc.idle()
  expect(hotspot.users[0]!['comment']).toMatch(/^up-/)
  for (const t of svc.tickets(id)) {
    expect(t.password).toMatch(/^\d{6}$/)
    expect(t.password).not.toBe(t.code)
  }
})

test('profil sans prix, à l’expiration inactive ou inconnu : rien n’est enregistré', async () => {
  await expect(svc.create(input({ profile: 'Bureau' }))).rejects.toMatchObject({ code: 'PROFILE_NO_PRICE' })
  await expect(svc.create(input({ profile: 'Casse' }))).rejects.toMatchObject({ code: 'PROFILE_INACTIVE' })
  await expect(svc.create(input({ profile: 'x' }))).rejects.toMatchObject({ code: 'NOT_FOUND' })
  expect(svc.batches(1)).toEqual([])
})

test.each([true, false])('coupure au milieu (dernier ticket reçu : %s) : la reprise complète sans doublon', async (received) => {
  cutAfter(27, received)
  const { id } = await svc.create(input())
  await svc.idle()
  expect(batchOf(id)).toMatchObject({ created: 27, activity: null, lastError: { code: 'ROUTER_TIMEOUT' } })
  expect(hotspot.users).toHaveLength(received ? 28 : 27)
  intercept = (_c, _p, next) => next()
  expect(svc.resume(id)).toMatchObject({ activity: 'sending' })
  await svc.idle()
  expect(batchOf(id)).toMatchObject({ created: 50, failed: 0, lastError: null })
  expect(hotspot.users).toHaveLength(50)
  expect(onRouter()).toEqual(codesOf(id))
})

test('code déjà pris sur le routeur : remplacé, même forme, même après une reprise', async () => {
  let refused = 0
  intercept = async (command, params, next) => {
    if (command === '/ip/hotspot/user/add' && refused < 3 && hotspot.users.length === 10 + refused) {
      refused += 1
      throw new AppError('ROUTER_TRAP', 'failure: already have user with this name for this server')
    }
    return next()
  }
  const { id } = await svc.create(input({ prefix: 'z', kind: 'digits' }))
  await svc.idle()
  expect(refused).toBe(3)
  expect(batchOf(id)).toMatchObject({ created: 50, failed: 0 })
  expect(onRouter()).toEqual(codesOf(id))
  for (const t of svc.tickets(id)) {
    expect(t.code).toMatch(/^z\d{6}$/)
    expect(t.password).toBe(t.code)
  }
})

test('ticket refusé : gardé avec son message, les autres passent, la reprise le renvoie', async () => {
  let n = 0
  intercept = async (command, _p, next) => {
    if (command === '/ip/hotspot/user/add' && ++n === 7) throw new AppError('ROUTER_TRAP', 'invalid value')
    return next()
  }
  const { id } = await svc.create(input())
  await svc.idle()
  expect(batchOf(id)).toMatchObject({ created: 49, failed: 1, lastError: null })
  expect(svc.tickets(id).find((t) => t.state === 'failed')!.error).toBe('invalid value')
  svc.resume(id)
  await svc.idle()
  expect(batchOf(id)).toMatchObject({ created: 50, failed: 0 })
})

test('refus en série : l’envoi s’arrête au dixième', async () => {
  const { id } = await svc.create(input())
  await svc.idle()
  hotspot.profiles.splice(1, 1)
  intercept = (_c, _p, next) => next()
  const calls = vi.fn()
  intercept = (command, _p, next) => {
    if (command === '/ip/hotspot/user/add') calls()
    return next()
  }
  hotspot.users.length = 0
  db.prepare("update tickets set state = 'pending'").run()
  svc.resume(id)
  await svc.idle()
  expect(calls).toHaveBeenCalledTimes(10)
  expect(batchOf(id)).toMatchObject({ created: 0, failed: 10, lastError: { code: 'ROUTER_TRAP' } })
})

test('droits insuffisants : arrêt immédiat, message dédié', async () => {
  intercept = async (command, _p, next) => {
    if (command === '/ip/hotspot/user/add') throw new AppError('ROUTER_TRAP', 'not enough permissions (9)')
    return next()
  }
  const { id } = await svc.create(input())
  await svc.idle()
  expect(batchOf(id)).toMatchObject({ created: 0, failed: 0, lastError: { code: 'ROUTER_FORBIDDEN' } })
})

test('un seul lot à la fois par routeur', async () => {
  const { id } = await svc.create(input())
  await expect(svc.create(input())).rejects.toMatchObject({ code: 'BATCH_RUNNING' })
  expect(() => svc.resume(id)).toThrow(expect.objectContaining({ code: 'BATCH_RUNNING' }))
  await svc.idle()
  await svc.create(input())
})

test('annuler garde les tickets utilisés, connectés ou expirant', async () => {
  const { id } = await svc.create(input({ quantity: 10 }))
  await svc.idle()
  const [sold, connected, used] = hotspot.users
  sold!['comment'] = 'dec/25/2026 10:00:00'
  hotspot.active.push({ user: connected!['name']! })
  used!['uptime'] = '5m3s'
  hotspot.users[3]!['uptime'] = '0s'
  hotspot.users.push({ '.id': '*999', name: 'dede', comment: 'Bureau' })
  const batch = await svc.cancel(id)
  expect(batch).toMatchObject({ created: 3, cancelled: 7, cancelledAt: '2026-12-24T' + new Date(2026, 11, 24, 10).toISOString().slice(11), activity: null })
  expect(onRouter()).toEqual([sold, connected, used].map((u) => u!['name']!).concat('dede').sort())
  expect(audit.recent(1)[0]).toMatchObject({ action: 'tickets.cancel', detail: '7 × 1-Jour (Cyber 1)' })
  await expect(svc.cancel(id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  expect(() => svc.resume(id)).toThrow()
})

test('annuler pendant l’envoi : arrêt, puis plus aucun ticket sur le routeur', async () => {
  intercept = async (_c, _p, next) => {
    await new Promise((resolve) => setTimeout(resolve, 2))
    return next()
  }
  const { id } = await svc.create(input())
  await vi.waitFor(() => expect(hotspot.users.length).toBeGreaterThan(5))
  const batch = await svc.cancel(id)
  expect(batch).toMatchObject({ created: 0, cancelled: 50 })
  expect(hotspot.users).toEqual([])
})

test('annulation coupée : signalée, puis terminée au second essai', async () => {
  const { id } = await svc.create(input())
  await svc.idle()
  let left = 30
  intercept = async (command, _p, next) => {
    if (command === '/ip/hotspot/user/remove' && left-- <= 0) throw new AppError('ROUTER_OFFLINE')
    return next()
  }
  await expect(svc.cancel(id)).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  expect(batchOf(id)).toMatchObject({ created: 20, cancelled: 30, cancelledAt: null })
  intercept = (_c, _p, next) => next()
  expect(await svc.cancel(id)).toMatchObject({ created: 0, cancelled: 50 })
})

test('fermeture pendant l’envoi : tout est enregistré, le lot se reprend au démarrage suivant', async () => {
  intercept = async (_c, _p, next) => {
    await new Promise((resolve) => setTimeout(resolve, 2))
    return next()
  }
  const { id } = await svc.create(input())
  await vi.waitFor(() => expect(hotspot.users.length).toBeGreaterThan(5))
  await svc.stop()
  expect(codesOf(id)).toEqual(onRouter())
  await expect(svc.create(input())).rejects.toBeInstanceOf(AppError)
  intercept = (_c, _p, next) => next()
  svc = service((command, params, opts) => hotspot.run(command, params, opts))
  svc.resume(id)
  await svc.idle()
  expect(batchOf(id)).toMatchObject({ created: 50 })
  expect(hotspot.users).toHaveLength(50)
})

test('la progression est annoncée par étapes, sans aucun code', async () => {
  const seen: BatchView[] = []
  svc.on('progress', (b) => seen.push(b))
  await svc.create(input())
  await svc.idle()
  expect(seen.map((b) => b.created)).toEqual([0, 20, 40, 50, 50])
  expect(seen.at(-1)!.activity).toBeNull()
  expect(JSON.stringify(seen)).not.toContain(hotspot.users[0]!['name'])
})

test('à imprimer : tickets neufs seulement, numéros inchangés, tout si le routeur ne répond pas', async () => {
  const { id } = await svc.create(input({ quantity: 5 }))
  await expect(svc.printable(id)).rejects.toMatchObject({ code: 'BATCH_RUNNING' })
  await svc.idle()
  const codes = svc.tickets(id).map((t) => t.code)
  const user = (i: number) => hotspot.users.find((u) => u['name'] === codes[i])!
  user(0)['comment'] = 'dec/25/2026 10:00:00'
  user(2)['uptime'] = '3m'
  hotspot.active.push({ user: codes[3]! })
  const list = await svc.printable(id)
  expect(list).toMatchObject({ used: 3, checked: true })
  expect(list.tickets.map((t) => [t.number, t.code])).toEqual([[2, codes[1]], [5, codes[4]]])

  intercept = async () => {
    throw new AppError('ROUTER_OFFLINE')
  }
  expect(await svc.printable(id)).toMatchObject({ used: 0, checked: false, tickets: { length: 5 } })
  intercept = (_c, _p, next) => next()
  svc.markPrinted(id)
  expect(batchOf(id).printedAt).toBe(new Date(2026, 11, 24, 10).toISOString())
  hotspot.users.length = 0
  await expect(svc.printable(id)).rejects.toMatchObject({ code: 'PRINT_NOTHING' })
  await svc.cancel(id)
  await expect(svc.printable(id)).rejects.toMatchObject({ code: 'PRINT_NOTHING' })
})

test('supprimer un routeur garde ses lots', async () => {
  const { id } = await svc.create(input({ quantity: 1 }))
  await svc.idle()
  new RouterRepository(db).delete(1)
  expect(repo.get(id)).toMatchObject({ routerId: null, routerName: 'Cyber 1', created: 1 })
  expect(() => svc.resume(id)).toThrow()
})

test('une base du lot 1 est migrée sans perte', () => {
  const old = openDatabase(tempDir() + '/ancienne.db')
  migrate(old, MIGRATIONS.slice(0, 1))
  new RouterRepository(old).insert(router('Ancien'))
  expect(migrate(old, MIGRATIONS)).toBe(3)
  expect(new RouterRepository(old).list()[0]!.name).toBe('Ancien')
  old.close()
})

test('règles : quantité, longueur selon la quantité, textes sûrs', () => {
  const ok = (patch: Partial<TicketBatchInput>): boolean => TicketBatchSchema.safeParse(input(patch)).success
  expect(ok({})).toBe(true)
  for (const quantity of [0, 501, 1.5]) expect(ok({ quantity })).toBe(false)
  expect(ok({ kind: 'digits', length: 5, quantity: 100 })).toBe(true)
  expect(ok({ kind: 'digits', length: 5, quantity: 101 })).toBe(false)
  expect(ok({ kind: 'digits', length: 6, quantity: 500 })).toBe(true)
  expect([minLength('digits', 10), minLength('digits', 11), minLength('mixed', 500)]).toEqual([4, 5, 4])
  for (const note of ['a"b', 'é', 'x'.repeat(31)]) expect(ok({ note })).toBe(false)
  expect(ok({ prefix: 'a-b' })).toBe(false)
  expect(ok({ timeLimit: 'x' })).toBe(false)
  for (const c of 'il o01') expect(CODE_CHARS.mixed).not.toContain(c)
})

test('500 tickets par le vrai protocole', async () => {
  const fake = await startFakeRouter({ handlers: hotspot.handlers })
  const session = await openSession({ host: '127.0.0.1', port: fake.port, tls: false, username: 'admin', password: '' })
  try {
    svc = service((command, params, opts) => session.run(command, params, opts))
    const { id } = await svc.create(input({ quantity: 500 }))
    await svc.idle()
    expect(batchOf(id)).toMatchObject({ created: 500 })
    expect(new Set(onRouter()).size).toBe(500)
    expect(await svc.cancel(id)).toMatchObject({ cancelled: 500 })
    expect(hotspot.users).toEqual([])
  } finally {
    session.close()
    await fake.close()
  }
}, 20_000)
