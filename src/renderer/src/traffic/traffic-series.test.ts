import { expect, test } from 'vitest'
import type { InterfaceCounters, TrafficSample } from '../../../shared/api'
import { addSample, emptyHistory, linePath, rateText, scaleTicks, shownInterface, type TrafficHistory } from './traffic-series'

const iface = (patch: Partial<InterfaceCounters>): InterfaceCounters => ({
  name: 'ether1', running: true, clientSide: false, rx: 0, tx: 0, ...patch
})
const sample = (at: number, ...interfaces: InterfaceCounters[]): TrafficSample => ({ at, interfaces })
const play = (...samples: TrafficSample[]): TrafficHistory => samples.reduce(addSample, emptyHistory)

test('débit vu des clients, inversé côté hotspot', () => {
  const h = play(
    sample(0, iface({}), iface({ name: 'wlan1', clientSide: true })),
    sample(2000, iface({ rx: 2_000_000, tx: 250_000 }), iface({ name: 'wlan1', clientSide: true, rx: 250_000, tx: 2_000_000 }))
  )
  const expected = [{ at: 2000, down: 8_000_000, up: 1_000_000 }]
  expect(h.series.get('ether1')).toEqual(expected)
  expect(h.series.get('wlan1')).toEqual(expected)
})

test('redémarrage, pause ou nouvelle interface : un trou, jamais une pointe', () => {
  const h = play(
    sample(0, iface({ rx: 5e9 })),
    sample(2000, iface({ rx: 100 })),
    sample(4000, iface({ rx: 250_100 })),
    sample(60_000, iface({ rx: 9e9 }), iface({ name: 'pppoe-out1', rx: 7e9 }))
  )
  expect(h.series.get('ether1')!.map((r) => r.down)).toEqual([null, 1_000_000, null])
  expect(h.series.get('pppoe-out1')!.map((r) => r.down)).toEqual([null])
})

test('cinq minutes gardées, interface disparue oubliée', () => {
  let h = play(sample(0, iface({}), iface({ name: 'b' })))
  for (let i = 1; i <= 200; i++) h = addSample(h, sample(i * 2000, iface({ rx: i })))
  expect(h.series.get('ether1')!.length).toBe(151)
  expect(h.series.has('b')).toBe(false)
})

test('interface montrée : choix gardé, sinon Internet, sinon la première', () => {
  const list = [iface({ name: 'ether2', running: false }), iface({ name: 'wlan1', clientSide: true }), iface({})]
  expect(shownInterface(list, 'wlan1')).toBe('wlan1')
  expect(shownInterface(list, 'pppoe-out1')).toBe('ether1')
  expect(shownInterface(list.slice(0, 1), null)).toBe('ether2')
  expect(shownInterface([], null)).toBeNull()
})

test('textes et graduations', () => {
  expect([null, 0, 320_400, 999_600, 8_400_000, 84e6, 1.25e9].map(rateText)).toEqual([
    '—', '0 kbit/s', '320 kbit/s', '1 Mbit/s', '8,4 Mbit/s', '84 Mbit/s', '1,3 Gbit/s'
  ])
  for (const max of [0, 99_000, 1_234_567, 8.4e6, 10e6, 95e6, 1.2e9]) {
    const ticks = scaleTicks(max)
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(max)
    expect(ticks.length).toBeGreaterThanOrEqual(4)
    expect(ticks.length).toBeLessThanOrEqual(6)
  }
  expect(scaleTicks(8.4e6)).toEqual([0, 2e6, 4e6, 6e6, 8e6, 10e6])
  // Ventes : 101,50 € par jour comme 180 000 Ar remplissent le graphique ; aucune vente garde une échelle lisible.
  expect(scaleTicks(101.5, 10)).toEqual([0, 25, 50, 75, 100, 125])
  expect(scaleTicks(0, 10)).toEqual([0, 2, 4, 6, 8, 10])
})

test('tracé coupé aux trous', () => {
  expect(linePath([{ x: 0, y: 1 }, { x: 1, y: 2 }, { x: 2, y: null }, { x: 3, y: 4 }])).toBe('M0.0 1.0L1.0 2.0M3.0 4.0')
})
