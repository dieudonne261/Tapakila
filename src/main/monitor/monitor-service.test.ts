import { beforeEach, expect, test, vi } from 'vitest'
import { AppError } from '../errors'
import type { Row } from '../routeros/client'
import { MonitorService } from './monitor-service'

let replies: Record<string, Row[] | AppError>
let calls: string[]
let now: number
let refreshHealth: ReturnType<typeof vi.fn<() => Promise<void>>>
let svc: MonitorService

beforeEach(() => {
  calls = []
  now = 1000
  refreshHealth = vi.fn<() => Promise<void>>(async () => undefined)
  replies = {
    '/ip/hotspot/active/print': [{ '.id': '*1' }, { '.id': '*2' }],
    '/ip/hotspot/print': [
      { interface: 'bridge-wifi', disabled: 'false' },
      { interface: 'ether5', disabled: 'true' }
    ],
    '/interface/bridge/port/print': [
      { interface: 'wlan1', bridge: 'bridge-wifi' },
      { interface: 'ether3', bridge: 'bridge-bureau' }
    ],
    '/interface/print': [
      { name: 'ether1', running: 'true', disabled: 'false', 'rx-byte': '900', 'tx-byte': '100' },
      { name: 'ether3', running: 'false', disabled: 'false', 'rx-byte': '0', 'tx-byte': '0' },
      { name: 'ether5', running: 'true', disabled: 'false', 'rx-byte': '1', 'tx-byte': '1' },
      { name: 'wlan1', running: 'true', disabled: 'false', 'rx-byte': '90', 'tx-byte': '800' },
      { name: 'bridge-wifi', running: 'true', disabled: 'false', 'rx-byte': '90', 'tx-byte': '800' },
      { name: '<pppoe-abc>', running: 'true', disabled: 'false', dynamic: 'true' },
      { name: 'ether9', running: 'false', disabled: 'true' }
    ]
  }
  const run = async (command: string): Promise<Row[]> => {
    calls.push(command)
    const reply = replies[command]!
    if (reply instanceof AppError) throw reply
    return reply
  }
  svc = new MonitorService({ routers: { connection: () => ({ run, refreshHealth }) }, now: () => now })
})

test('connectés comptés, état du routeur rafraîchi', async () => {
  expect(await svc.clients(1)).toBe(2)
  expect(refreshHealth).toHaveBeenCalledTimes(1)
})

test('interfaces utiles, côté clients reconnu sur le pont du hotspot et ses ports', async () => {
  const sample = await svc.traffic(1)
  expect(sample.at).toBe(1000)
  expect(sample.interfaces.map((i) => [i.name, i.clientSide])).toEqual([
    ['ether1', false],
    ['ether3', false],
    ['ether5', false],
    ['wlan1', true],
    ['bridge-wifi', true]
  ])
  expect(sample.interfaces[0]).toEqual({ name: 'ether1', running: true, clientSide: false, rx: 900, tx: 100 })
})

test('côté des interfaces redemandé une fois par minute', async () => {
  await svc.traffic(1)
  now += 2000
  await svc.traffic(1)
  expect(calls.filter((c) => c === '/ip/hotspot/print')).toHaveLength(1)
  now += 60_000
  await svc.traffic(1)
  expect(calls.filter((c) => c === '/ip/hotspot/print')).toHaveLength(2)
})

test('routeur sans hotspot : débit quand même ; droits ou connexion : erreur claire', async () => {
  replies['/ip/hotspot/print'] = new AppError('ROUTER_TRAP', 'no such command')
  expect((await svc.traffic(1)).interfaces.every((i) => !i.clientSide)).toBe(true)
  replies['/interface/print'] = new AppError('ROUTER_TRAP', 'not enough permissions (9)')
  await expect(svc.traffic(1)).rejects.toMatchObject({ code: 'ROUTER_FORBIDDEN' })
  replies['/ip/hotspot/active/print'] = new AppError('ROUTER_OFFLINE')
  await expect(svc.clients(1)).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
})
