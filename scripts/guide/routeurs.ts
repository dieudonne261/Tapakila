// Deux routeurs d'exemple pour les captures du guide : noms, codes et appareils inventés.
import { createFakeHotspot } from '../../src/main/routeros/testing/fake-hotspot'
import { startFakeRouter } from '../../src/main/routeros/testing/fake-router'

type Row = Record<string, string>
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const two = (n: number): string => String(n).padStart(2, '0')
const routerDate = (d: Date): string => `${MONTHS[d.getMonth()]}/${two(d.getDate())}/${d.getFullYear()}`
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'

/** Tarifs, comme ceux que le script de captures crée dans Tapakila. */
const RATES = [
  { name: '1-Heure', price: 500, validity: '1h', share: 0.45 },
  { name: '3-Heures', price: 1000, validity: '3h', share: 0.3 },
  { name: '1-Jour', price: 2000, validity: '1d', share: 0.2 },
  { name: '7-Jours', price: 10000, validity: '7d', share: 0.05 }
] as const

interface Site {
  port: number
  seed: number
  clients: number
  perDay: number
  network: string
  cpu: number
  ppp: boolean
}

function site({ port, seed: start, clients: count, perDay, network, cpu, ppp }: Site) {
  let seed = start
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
  const code = (): string => Array.from({ length: 6 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('')
  const rate = () => {
    let r = random()
    return RATES.find((x) => (r -= x.share) < 0) ?? RATES[0]
  }
  const mac = (n: number): string => `A4:5E:60:${two(port % 100)}:1B:${n.toString(16).padStart(2, '0').toUpperCase()}`
  const phones = ['Galaxy-A15', 'Redmi-12', 'iPhone', 'TECNO-SPARK', 'itel-A70', 'Infinix-HOT', 'PC-Accueil', 'HUAWEI-Y9']

  const clients = Array.from({ length: count }, (_, i) => {
    const { name, validity } = rate()
    const span = { '1h': 55, '3h': 170, '1d': 1200, '7d': 9000 }[validity]
    const end = new Date(Date.now() + Math.max(4, random() * span) * 60_000)
    return {
      user: code(),
      profile: name,
      comment: `${routerDate(end)} ${two(end.getHours())}:${two(end.getMinutes())}:${two(end.getSeconds())}`,
      address: `${network}.${i + 11}`,
      'mac-address': mac(i),
      uptime: `${Math.floor(random() * 2)}h${Math.floor(random() * 58) + 1}m`,
      'bytes-in': String(Math.round((random() * 40 + 2) * 1e6)),
      'bytes-out': String(Math.round((random() * 700 + 30) * 1e6))
    }
  })

  const now = new Date()
  const scripts = Array.from({ length: 55 }, (_, back) => {
    const day = new Date(now.getTime() - (54 - back) * 86_400_000)
    const date = routerDate(day)
    const weekend = day.getDay() === 0 || day.getDay() === 6 ? 1.35 : 1
    return Array.from({ length: Math.round((perDay + random() * perDay * 0.6) * weekend) }, () => 7.8 * 3600 + ((random() + random()) / 2) * 11 * 3600)
      .map(Math.floor)
      .sort((a, b) => a - b)
      .filter((s) => back < 54 || s < now.getHours() * 3600 + now.getMinutes() * 60 - 120)
      .map((s) => {
        const { name, price, validity } = rate()
        const time = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
        return {
          name: [date, time, code(), price, `${network}.9`, mac(9), validity, name, 'vc-1'].join('-|-'),
          source: date,
          comment: 'mikhmon'
        }
      })
  }).flat()

  const hotspot = createFakeHotspot({
    users: [
      ...clients.map(({ user, profile, comment, uptime }): Row => ({ name: user, profile, comment, uptime })),
      { name: code(), profile: '1-Jour', comment: `${routerDate(new Date(Date.now() + 40_000_000))} 09:30:00`, disabled: 'true' }
    ],
    active: clients.map(({ profile: _p, comment: _c, ...session }) => session),
    cookies: clients.map((c) => ({ user: c.user, 'mac-address': c['mac-address'], 'expires-in': '2d14h' })),
    hosts: [
      ...clients.map((c) => ({ 'mac-address': c['mac-address'], address: c.address, authorized: 'true', bypassed: 'false' })),
      { 'mac-address': mac(80), address: `${network}.80`, authorized: 'false', bypassed: 'false' },
      { 'mac-address': mac(90), address: `${network}.90`, authorized: 'false', bypassed: 'true' }
    ],
    scripts,
    bindings: [
      { 'mac-address': mac(90), type: 'bypassed', comment: 'Imprimante', disabled: 'false' },
      { 'mac-address': mac(91), type: 'bypassed', comment: 'PC accueil', disabled: 'false' },
      { 'mac-address': mac(92), type: 'blocked', comment: 'Voisin', disabled: 'false' }
    ],
    leases: [
      ...clients.slice(0, 9).map((c, i) => ({
        address: c.address, 'mac-address': c['mac-address'], 'host-name': phones[i % phones.length]!, dynamic: 'true', status: 'bound', 'last-seen': `${i * 3 + 1}m`
      })),
      { address: `${network}.90`, 'mac-address': mac(90), 'host-name': 'EPSON-L3250', comment: 'Imprimante', dynamic: 'false', status: 'bound', 'last-seen': '6m' }
    ],
    ppp: ppp
      ? {
          active: [
            { name: 'rakoto.jean', service: 'pppoe', 'caller-id': mac(120), address: '10.20.0.12', uptime: '3d4h' },
            { name: 'soa.zara', service: 'pppoe', 'caller-id': mac(121), address: '10.20.0.13', uptime: '6h12m' },
            { name: 'hanitra', service: 'pppoe', 'caller-id': mac(122), address: '10.20.0.14', uptime: '1d2h' }
          ],
          profiles: [{ name: 'default', default: 'true' }, { name: 'default-encryption', default: 'true' }],
          servers: [{ 'service-name': 'internet', interface: 'ether3', 'default-profile': 'default', disabled: 'false' }],
          pools: [{ name: 'abonnes', ranges: '10.20.0.10-10.20.0.250' }, { name: 'hotspot', ranges: `${network}.10-${network}.250` }]
        }
      : {}
  })

  const started = Date.now()
  const bytes = (mbits: number, offset: number): string => {
    const s = (Date.now() - started) / 1000 + 400
    // Pente toujours positive : un compteur qui recule laisserait un trou dans la courbe.
    const wave = 6.5 * Math.sin(s / 23 + offset) + 2.6 * Math.sin(s / 7.3 + offset * 2) + 0.45 * Math.sin(s / 2.9)
    return String(Math.round(1e9 + (mbits * 1e6 * (s + wave)) / 8))
  }
  const flow = (name: string, down: number, up: number, clientSide: boolean): Row => ({
    name, running: 'true', disabled: 'false',
    'rx-byte': clientSide ? bytes(up, 2) : bytes(down, 0),
    'tx-byte': clientSide ? bytes(down, 0) : bytes(up, 2)
  })
  const reply = (rows: Row[]) => [...rows.map((row) => ['!re', ...Object.entries(row).map(([k, v]) => `=${k}=${v}`)]), ['!done']]
  return startFakeRouter({
    port,
    username: 'tapakila',
    handlers: {
      ...hotspot.handlers,
      '/system/resource/print': () =>
        reply([{
          version: '6.49.18 (stable)', 'board-name': 'hAP ac2', 'cpu-load': String(Math.round(cpu + 6 * Math.sin(Date.now() / 20_000))),
          'total-memory': '134217728', 'free-memory': '72000000', uptime: port % 2 ? '12d4h12m' : '5d9h'
        }]),
      '/interface/print': () =>
        reply([
          flow('ether1', 11.4, 1.6, false),
          { name: 'ether2', running: 'false', disabled: 'false', 'rx-byte': '0', 'tx-byte': '0' },
          flow('wlan1', 6.2, 0.8, true),
          flow('bridge-wifi', 11.1, 1.5, true)
        ]),
      '/ip/hotspot/print': () => reply([{ interface: 'bridge-wifi', disabled: 'false' }]),
      '/interface/bridge/port/print': () => reply([{ interface: 'wlan1', bridge: 'bridge-wifi' }])
    }
  })
}

void Promise.all([
  site({ port: 8731, seed: 8731, clients: 14, perDay: 22, network: '10.5.50', cpu: 24, ppp: true }),
  site({ port: 8732, seed: 5711, clients: 6, perDay: 9, network: '10.6.50', cpu: 11, ppp: false })
]).then(() => console.log('Routeurs d’exemple prêts : 8731 et 8732'))
