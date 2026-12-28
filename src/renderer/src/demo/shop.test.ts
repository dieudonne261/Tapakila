import { describe, expect, test, vi } from 'vitest'
import type { MikroApi } from '../../../shared/api'
import type { Result } from '../../../shared/result'
import { batchState } from '../tickets/ticket-form'
import { addSample, emptyHistory } from '../traffic/traffic-series'
import { createShop } from './shop'

const real = { print: { sample: vi.fn(async () => ({ ok: true, value: 'planche' })) } } as unknown as MikroApi
const at = (iso: string) => () => new Date(iso)
const shop = (iso = '2026-12-28T15:30:00', currency = 'Ar') => createShop({ real, currency, now: at(iso) })
async function value<T>(call: Promise<Result<T>>): Promise<T> {
  const res = await call
  if (!res.ok) throw new Error(res.code)
  return res.value
}

describe('chaque étape de la visite trouve son composant', () => {
  test('routeurs en ligne, clients, appareils, réseau', async () => {
    const { api } = shop()
    const routers = await value(api.routers.list())
    expect(routers.length).toBe(2)
    expect((await value(api.routers.statuses())).every((s) => s.state === 'online' && s.health)).toBe(true)
    const routerId = routers[0]!.id
    const clients = await value(api.active.list({ routerId }))
    expect(clients.length).toBe(await value(api.monitor.clients({ routerId })))
    expect(clients.every((c) => c.profile !== null && c.timeLeft !== null)).toBe(true)
    expect((await value(api.active.disabled({ routerId }))).length).toBeGreaterThan(0)
    expect(new Set((await value(api.active.hosts({ routerId }))).map((h) => h.state))).toEqual(new Set(['connected', 'waiting', 'bypassed']))
    for (const list of [api.network.access, api.network.leases, api.network.cookies]) expect((await value(list({ routerId }))).length).toBeGreaterThan(0)
  })

  test('un lot prêt, un lot à reprendre, un profil à réparer, un abonné en retard', async () => {
    const { api } = shop()
    const routerId = (await value(api.routers.list()))[0]!.id
    const batches = await value(api.tickets.batches({ routerId }))
    expect(batches.map((b) => batchState(b).state)).toEqual(expect.arrayContaining(['ready', 'incomplete']))
    expect(batchState(batches[0]!).state).toBe('ready')
    expect((await value(api.tickets.codes({ id: batches[0]!.id }))).length).toBe(batches[0]!.quantity)
    expect((await value(api.profiles.list({ routerId }))).some((p) => p.expire !== 'none' && !p.monitored)).toBe(true)
    const { subscribers } = await value(api.pppoe.subscribers({ routerId }))
    expect(subscribers.map((s) => s.state)).toEqual(expect.arrayContaining(['late', 'soon', 'ok', 'suspended']))
    const late = subscribers.filter((s) => s.state === 'late').length
    expect(await value(api.pppoe.late())).toEqual({ late, total: subscribers.filter((s) => s.state !== 'suspended').length })
  })

  test('la courbe a déjà cinq minutes de mesures, sans trou', () => {
    const history = shop().pastTraffic().reduce(addSample, emptyHistory)
    const rates = history.series.get('ether1')!
    expect(rates.length).toBeGreaterThan(140)
    expect(rates.every((r) => r.down !== null && r.down > 1e6 && r.down < 60e6)).toBe(true)
  })

  test('la caisse est fermée au début de sa page, puis ouverte', async () => {
    const demo = shop()
    const changed = vi.fn()
    demo.api.on.salesChanged(changed)
    demo.scene('cash.float')
    expect((await value(demo.api.cash.state())).session).toBeNull()
    demo.scene('cash.sales')
    expect(changed).toHaveBeenCalled()
    const { session } = await value(demo.api.cash.state())
    expect(session!.movements.length).toBeGreaterThan(1)
    expect(session!.expected).toBe(session!.float + session!.sales.amount + session!.entries - session!.exits - session!.carried)
    // Retour en arrière dans la visite.
    demo.scene('cash.page')
    expect((await value(demo.api.cash.state())).session).toBeNull()
  })
})

describe('des chiffres qui se tiennent', () => {
  test.each(['2026-12-28T15:30:00', '2026-12-01T00:20:00', '2026-03-31T07:00:00'])('ventes du %s', async (iso) => {
    const { api } = shop(iso)
    for (const kind of ['day', 'week', 'month'] as const) {
      const report = await value(api.sales.report({ kind, day: iso.slice(0, 10), routerId: null, currency: null }))
      const sum = (list: { count: number; amount: number }[]) => list.reduce((a, b) => ({ count: a.count + b.count, amount: a.amount + b.amount }), { count: 0, amount: 0 })
      expect(report.total.count, kind).toBeGreaterThan(0)
      for (const part of [report.buckets, report.byProfile, report.byRouter]) {
        const { count, amount } = sum(part)
        expect(count).toBe(report.total.count)
        expect(amount).toBeCloseTo(report.total.amount, 5)
      }
      expect(report.sales.every((s) => s.soldAt < iso)).toBe(true)
      expect(report.sales[0]!.soldAt >= report.sales.at(-1)!.soldAt).toBe(true)
    }
  })

  test('un seul routeur : ses ventes seulement', async () => {
    const { api } = shop()
    const [first] = await value(api.routers.list())
    const report = await value(api.sales.report({ kind: 'month', day: '2026-12-28', routerId: first!.id, currency: null }))
    expect(report.byRouter.map((r) => r.name)).toEqual([first!.name])
  })

  test('prix dans la devise du commerce : pas de centimes en ariary, pas de 500 € l’heure', async () => {
    const price = async (currency: string) => {
      const { api } = shop(undefined, currency)
      const routerId = (await value(api.routers.list()))[0]!.id
      return (await value(api.profiles.list({ routerId })))[0]!.price
    }
    expect(await price('Ar')).toBe(500)
    expect(await price('€')).toBe(0.5)
  })

  test('la même boutique d’une lecture à l’autre', async () => {
    const { api } = shop()
    const routerId = (await value(api.routers.list()))[0]!.id
    expect(await value(api.active.list({ routerId }))).toEqual(await value(api.active.list({ routerId })))
  })
})

test('rien ne peut être écrit : toute autre action est refusée, et rien n’atteint le vrai logiciel', async () => {
  const { api } = shop()
  expect(await api.active.disconnect({ routerId: 1, id: '*1', user: 'x' })).toMatchObject({ ok: false })
  expect(await api.routers.remove({ id: 1 })).toMatchObject({ ok: false })
  expect(await api.cash.close({ counted: 0, unused: 0, comment: '', expected: 0 })).toMatchObject({ ok: false })
  expect(await api.print.print({ id: 0 })).toMatchObject({ ok: false })
  // Seule exception : la planche d'exemple, au nom du commerce.
  expect(await value(api.print.prepare({ id: 1, model: 'normal' }))).toBe('planche')
})
