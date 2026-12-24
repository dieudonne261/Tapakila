import { beforeEach, expect, test } from 'vitest'
import { AuditService } from '../audit/audit-service'
import { CashRepository } from '../cash/cash-repository'
import { CashService } from '../cash/cash-service'
import type { DB } from '../db/database'
import { RouterRepository } from '../routers/router-repository'
import { migratedDb } from '../testing/db'
import { PaymentService } from './payment-service'
import { SubscriberRepository } from './subscriber-repository'

let db: DB
let routers: RouterRepository
let repo: SubscriberRepository
let cash: CashService
let svc: PaymentService
let now: Date
let id: number

beforeEach(() => {
  db = migratedDb()
  now = new Date(2026, 11, 24, 10, 0, 0)
  routers = new RouterRepository(db)
  routers.insert({
    name: 'Cyber 1', host: '10.0.0.1', port: 8728, useTls: false, username: 'a', passwordEnc: Buffer.from('x'), hotspotName: '', currency: 'Ar'
  })
  repo = new SubscriberRepository(db)
  const audit = new AuditService(db)
  cash = new CashService({
    repo: new CashRepository(db), sync: { refresh: async () => undefined }, settings: { get: () => ({ currency: 'Ar', businessName: 'x' }) },
    engine: { logoUrl: '', toPdf: async () => new Uint8Array(), print: async () => true, save: async () => true }, audit, now: () => now
  })
  svc = new PaymentService({ repo, cash, audit, transaction: (run) => db.transaction(run)(), now: () => now })
  id = repo.track(
    { routerId: 1, routerName: 'Cyber 1', name: 'rakoto', phone: '034', monthly: 50_000, dueOn: '2026-12-10' }, now.toISOString()
  )
})

const pay = (dueOn: string, patch: { months?: number; amount?: number } = {}) =>
  svc.pay({ subscriberId: id, months: 1, amount: 50_000, dueOn, ...patch })
const due = () => repo.get(id)!.dueOn
const code = (name: string) => expect.objectContaining({ code: name })

test('encaisser : échéance avancée, entrée dans la caisse ouverte', () => {
  cash.open({ float: 0 })
  expect(pay('2027-02-10', { months: 2, amount: 100_000 })).toEqual({ dueOn: '2027-02-10', inCash: true })
  expect(due()).toBe('2027-02-10')
  expect(cash.state().session).toMatchObject({ entries: 100_000, movements: [{ reason: 'Abonnement rakoto, 2 mois', amount: 100_000 }] })
  expect(svc.payments({ subscriberId: id })).toMatchObject([
    { months: 2, amount: 100_000, currency: 'Ar', dueBefore: '2026-12-10', dueAfter: '2027-02-10', cash: 'open', cancellable: true }
  ])
  expect(repo.received(1, 'Ar', '2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z')).toEqual({ count: 1, amount: 100_000 })
})

test('caisse fermée, routeur décoché ou mois offert : payé, hors caisse', () => {
  expect(pay('2027-01-10').inCash).toBe(false)
  cash.open({ float: 0 })
  expect(pay('2027-02-10', { amount: 0 }).inCash).toBe(false)
  cash.setRouters({ ids: [] })
  expect(pay('2027-03-10').inCash).toBe(false)
  expect(cash.state().session!.entries).toBe(0)
  expect(svc.payments({ subscriberId: id }).map((p) => p.cash)).toEqual(['none', 'none', 'none'])
})

test('double clic : le deuxième paiement est refusé, rien n’est écrit', () => {
  cash.open({ float: 0 })
  pay('2027-01-10')
  expect(() => pay('2027-01-10')).toThrow(code('PAYMENT_CHANGED'))
  expect(svc.payments({ subscriberId: id })).toHaveLength(1)
  expect(cash.state().session!.movements).toHaveLength(1)
})

test('abonné suspendu : le mois part d’aujourd’hui', () => {
  repo.setState(id, 'suspended')
  expect(pay('2027-01-24').dueOn).toBe('2027-01-24')
  expect(repo.get(id)!.dueDay).toBe(24)
})

test('annuler : dernier paiement seulement, échéance et caisse rétablies', () => {
  cash.open({ float: 0 })
  pay('2027-01-10')
  pay('2027-02-10')
  const [last, first] = svc.payments({ subscriberId: id })
  expect(first!.cancellable).toBe(false)
  expect(() => svc.cancel({ id: first!.id, reason: 'erreur' })).toThrow(code('PAYMENT_CHANGED'))
  expect(svc.cancel({ id: last!.id, reason: 'erreur' })).toEqual({ dueRestored: true, cashRemoved: true })
  expect(due()).toBe('2027-01-10')
  expect(cash.state().session!.entries).toBe(50_000)
  expect(svc.payments({ subscriberId: id }).map((p) => [p.cancelReason, p.cancellable])).toEqual([['erreur', false], [null, true]])
  expect(repo.received(1, 'Ar', '2026-12-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z').count).toBe(1)
})

test('annuler après la clôture : la caisse clôturée ne change pas', () => {
  cash.open({ float: 0 })
  pay('2027-01-10')
  cash.close({ counted: 50_000, unused: 0, comment: '', expected: 50_000 })
  cash.open({ float: 50_000 })
  const [payment] = svc.payments({ subscriberId: id })
  expect(payment!.cash).toBe('closed')
  expect(svc.cancel({ id: payment!.id, reason: 'erreur' })).toEqual({ dueRestored: true, cashRemoved: false })
  expect(cash.state()).toMatchObject({ previous: { entries: 50_000 }, session: { entries: 0 } })
})

test('échéance corrigée à la main depuis le paiement : l’annulation n’y touche pas', () => {
  pay('2027-01-10')
  repo.track({ routerId: 1, routerName: 'Cyber 1', name: 'rakoto', phone: '034', monthly: 50_000, dueOn: '2027-01-15' }, 'x')
  expect(svc.cancel({ id: svc.payments({ subscriberId: id })[0]!.id, reason: 'erreur' }).dueRestored).toBe(false)
  expect(due()).toBe('2027-01-15')
})

test('mouvement supprimé dans Caisse : le paiement reste, hors caisse', () => {
  cash.open({ float: 0 })
  pay('2027-01-10')
  cash.removeMovement({ id: cash.state().session!.movements[0]!.id })
  expect(svc.payments({ subscriberId: id })[0]).toMatchObject({ cash: 'none', amount: 50_000 })
})

test('jour voulu gardé quand la fiche est enregistrée sans changer l’échéance', () => {
  const track = (dueOn: string) =>
    repo.track({ routerId: 1, routerName: 'Cyber 1', name: 'rakoto', phone: '', monthly: 1, dueOn }, 'x')
  track('2027-01-31')
  pay('2027-02-28')
  track('2027-02-28')
  expect(pay('2027-03-31').dueOn).toBe('2027-03-31')
})
