// Faux routeur MikroTik pour essayer Tapakila sans matériel : npm run fake-router -- [port] [7] [maison]
// « 7 » : RouterOS 7 ; « 7 maison » : routeur neuf qui bloque encore le hotspot et les tâches planifiées.
import { createFakeHotspot } from '../src/main/routeros/testing/fake-hotspot'
import { startFakeRouter } from '../src/main/routeros/testing/fake-router'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const two = (n: number): string => String(n).padStart(2, '0')
/** Date d'expiration écrite par le routeur dans le commentaire d'un ticket. */
function expiresIn(minutes: number): string {
  const d = new Date(Date.now() + minutes * 60_000)
  return `${MONTHS[d.getMonth()]}/${two(d.getDate())}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}
const v7 = process.argv[3] === '7'
const mode = process.argv[4] === 'maison' ? 'no' : 'yes'
const mac = (n: number): string => `A4:5E:60:0C:1B:${n.toString(16).padStart(2, '0').toUpperCase()}`
const clients = Array.from({ length: 23 }, (_, i) => ({
  user: `client${two(i + 1)}`,
  profile: i % 3 === 0 ? '1-Heure' : '1-Jour',
  address: `10.5.50.${i + 10}`,
  'mac-address': mac(i),
  uptime: i < 5 ? `${i * 9 + 2}s` : `${i}h${i + 3}m`,
  'bytes-in': String((i + 1) * 1_700_000),
  'bytes-out': String((i + 1) * 38_000_000)
}))

/** Ventes des 40 derniers jours, telles que les profils les enregistrent ; le hasard est fixe. */
let seed = Number(process.argv[2] ?? 8728)
const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
const sales = Array.from({ length: 41 }, (_, back) => {
  const day = new Date(Date.now() - (40 - back) * 86_400_000)
  const date = v7
    ? `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`
    : `${MONTHS[day.getMonth()]}/${two(day.getDate())}/${day.getFullYear()}`
  return Array.from({ length: 12 + Math.floor(random() * 20) }, () => 7 * 3600 + Math.floor(random() * 13 * 3600))
    .sort((a, b) => a - b)
    .filter((s) => back < 40 || s < day.getHours() * 3600 + day.getMinutes() * 60)
    .map((s) => {
      const hour = random() < 0.4
      const time = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
      const code = Math.floor(random() * 2e9).toString(36)
      return {
        name: [date, time, code, hour ? 500 : 1500, '10.5.50.9', mac(9), hour ? '1h' : '1d', hour ? '1-Heure' : '1-Jour', 'vc-1'].join('-|-'),
        source: date,
        comment: 'mikhmon'
      }
    })
}).flat()

/** Profils tels que Mikhmon les laisse sur un routeur, avec des tickets et des clients en ligne. */
const hotspot = createFakeHotspot({
  ...(v7 ? { v7: { hotspot: mode, scheduler: mode } } : {}),
  profiles: [
    { name: '1-Heure', 'rate-limit': '1M/2M', 'shared-users': '1', 'on-login': ':put (",remc,500,1h,0,,Disable,"); {}' },
    { name: '1-Jour', 'rate-limit': '2M/4M', 'shared-users': '1', 'on-login': ':put (",rem,1500,1d,0,,Enable,"); {}' },
    { name: 'Bureau', 'shared-users': 'unlimited', 'on-login': ':log info "bureau"' }
  ],
  schedulers: [{ name: '1-Heure', comment: 'Monitor Profile 1-Heure', disabled: 'false' }],
  users: [
    ...['a1', 'a2', 'a3'].map((name) => ({ name, profile: '1-Heure', comment: 'vc-demo' })),
    ...clients.map((c, i) => ({ name: c.user, profile: c.profile, comment: expiresIn(20 + i * 47), uptime: c.uptime })),
    { name: 'bloque01', profile: '1-Jour', comment: expiresIn(300), disabled: 'true' }
  ],
  active: [
    ...clients.map(({ profile: _profile, ...session }) => session),
    { user: 'T-' + mac(60), address: '10.5.50.60', 'mac-address': mac(60), uptime: '3m', 'session-time-left': '27m' }
  ],
  scripts: sales,
  bindings: [
    { 'mac-address': mac(81), type: 'bypassed', comment: 'Imprimante', disabled: 'false' },
    { 'mac-address': mac(90), type: 'blocked', comment: 'Voisin', disabled: 'false' },
    { address: '10.5.50.200-10.5.50.210', type: 'regular', comment: '', disabled: 'true' }
  ],
  leases: [
    ...clients.map((c, i) => ({
      address: c.address,
      'mac-address': c['mac-address'],
      'host-name': i % 4 === 0 ? '' : `Galaxy-A${i + 10}`,
      dynamic: 'true',
      status: 'bound',
      'last-seen': `${i}m12s`
    })),
    { address: '10.5.50.81', 'mac-address': mac(81), 'host-name': 'EPSON', comment: 'Imprimante', dynamic: 'false', status: 'waiting', 'last-seen': 'never' }
  ],
  ppp: {
    secrets: [
      ...['rakoto', 'rabe', 'soa', 'naivo'].map((name, i) => ({
        name, password: 'essai', service: 'pppoe', profile: i % 2 === 0 ? 'Maison-5M' : 'Bureau-10M', disabled: 'false'
      })),
      { name: 'vpn-bureau', password: 'essai', service: 'l2tp', profile: 'default', disabled: 'false' }
    ],
    active: [
      { name: 'rakoto', service: 'pppoe', 'caller-id': mac(120), address: '10.20.0.12', uptime: '3d4h' },
      { name: 'soa', service: 'pppoe', 'caller-id': mac(121), address: '10.20.0.13', uptime: '52m' }
    ],
    profiles: [
      { name: 'default', default: 'true' },
      { name: 'default-encryption', default: 'true' },
      { name: 'Maison-5M', 'rate-limit': '1M/5M', 'local-address': '10.20.0.1', 'remote-address': 'abonnes', 'only-one': 'yes' },
      { name: 'Bureau-10M', 'rate-limit': '5M/10M', 'local-address': '10.20.0.1', 'remote-address': 'abonnes', 'only-one': 'yes' }
    ],
    servers: [{ 'service-name': 'internet', interface: 'ether3', 'default-profile': 'default', disabled: 'false' }],
    pools: [{ name: 'abonnes', ranges: '10.20.0.10-10.20.0.250' }, { name: 'hotspot', ranges: '10.5.50.10-10.5.50.250' }]
  },
  cookies: clients.map((c) => ({ user: c.user, 'mac-address': c['mac-address'], 'expires-in': '2d4h' })),
  hosts: [
    ...clients.map((c) => ({ 'mac-address': c['mac-address'], address: c.address, authorized: 'true', bypassed: 'false' })),
    { 'mac-address': mac(80), address: '10.5.50.80', authorized: 'false', bypassed: 'false' },
    { 'mac-address': mac(81), address: '10.5.50.81', authorized: 'false', bypassed: 'true' }
  ]
})

const reply = (rows: Record<string, string>[]) => [
  ...rows.map((row) => ['!re', ...Object.entries(row).map(([k, v]) => `=${k}=${v}`)]),
  ['!done']
]
const started = Date.now()
/** Octets passés depuis le lancement, autour de `mbits` Mbit/s, avec des vagues ; ne recule jamais. */
function bytes(mbits: number, offset: number): string {
  const s = (Date.now() - started) / 1000
  return String(Math.round(1e9 + (mbits * 1e6 * (s + 4 * Math.sin(s / 6 + offset) + 0.4 * Math.sin(s / 1.7))) / 8))
}
// Le routeur émet vers les clients (pont, Wi-Fi) ce qu'il reçoit d'Internet (ether1).
const flow = (name: string, down: number, up: number, clientSide: boolean) => ({
  name,
  running: 'true',
  disabled: 'false',
  'rx-byte': clientSide ? bytes(up, 2) : bytes(down, 0),
  'tx-byte': clientSide ? bytes(down, 0) : bytes(up, 2)
})
/** Charge du processeur imposée (essai de l'alerte) : FAKE_CPU=95 npm run fake-router */
const cpuLoad = (): string => process.env['FAKE_CPU'] ?? String(Math.round(34 + 12 * Math.sin(Date.now() / 20_000)))
const system = {
  '/system/resource/print': () =>
    reply([
      {
        version: v7 ? '7.26 (stable)' : '6.49.18 (stable)',
        'board-name': 'hAP',
        'cpu-load': cpuLoad(),
        'total-memory': '134217728',
        'free-memory': '56000000',
        uptime: '1w5d4h12m'
      }
    ]),
  '/interface/print': () =>
    reply([
      flow('ether1', 8.4, 1.2, false),
      { name: 'ether2', running: 'false', disabled: 'false', 'rx-byte': '0', 'tx-byte': '0' },
      flow('wlan1', 5.1, 0.7, true),
      flow('bridge-wifi', 8.1, 1.1, true)
    ]),
  '/ip/hotspot/print': () => reply([{ interface: 'bridge-wifi', disabled: 'false' }]),
  '/interface/bridge/port/print': () => reply([{ interface: 'wlan1', bridge: 'bridge-wifi' }])
}

async function main(): Promise<void> {
  const router = await startFakeRouter({ port: Number(process.argv[2] ?? 8728), handlers: { ...hotspot.handlers, ...system } })
  console.log(`Faux routeur MikroTik sur 127.0.0.1:${router.port} (utilisateur admin, mot de passe vide)`)
  console.log('Ctrl+C pour arrêter.')
  process.on('SIGINT', () => {
    void router.close().then(() => process.exit(0))
  })
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
