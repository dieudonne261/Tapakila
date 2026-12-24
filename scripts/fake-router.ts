// Faux routeur MikroTik pour essayer Tapakila sans matériel : npm run fake-router [port]
import { createFakeHotspot } from '../src/main/routeros/testing/fake-hotspot'
import { startFakeRouter } from '../src/main/routeros/testing/fake-router'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const two = (n: number): string => String(n).padStart(2, '0')
/** Date d'expiration écrite par le routeur dans le commentaire d'un ticket. */
function expiresIn(minutes: number): string {
  const d = new Date(Date.now() + minutes * 60_000)
  return `${MONTHS[d.getMonth()]}/${two(d.getDate())}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}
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

/** Profils tels que Mikhmon les laisse sur un routeur, avec des tickets et des clients en ligne. */
const hotspot = createFakeHotspot({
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
  cookies: clients.map((c) => ({ user: c.user, 'mac-address': c['mac-address'] })),
  hosts: [
    ...clients.map((c) => ({ 'mac-address': c['mac-address'], address: c.address, authorized: 'true', bypassed: 'false' })),
    { 'mac-address': mac(80), address: '10.5.50.80', authorized: 'false', bypassed: 'false' },
    { 'mac-address': mac(81), address: '10.5.50.81', authorized: 'false', bypassed: 'true' }
  ]
})

async function main(): Promise<void> {
  const router = await startFakeRouter({ port: Number(process.argv[2] ?? 8728), handlers: hotspot.handlers })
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
