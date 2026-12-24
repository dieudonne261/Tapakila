// Faux routeur MikroTik pour essayer Tapakila sans matériel : npm run fake-router [port]
import { createFakeHotspot } from '../src/main/routeros/testing/fake-hotspot'
import { startFakeRouter } from '../src/main/routeros/testing/fake-router'

/** Profils tels que Mikhmon les laisse sur un routeur, avec quelques tickets. */
const hotspot = createFakeHotspot({
  profiles: [
    { name: '1-Heure', 'rate-limit': '1M/2M', 'shared-users': '1', 'on-login': ':put (",remc,500,1h,0,,Disable,"); {}' },
    { name: '1-Jour', 'rate-limit': '2M/4M', 'shared-users': '1', 'on-login': ':put (",rem,1500,1d,0,,Enable,"); {}' },
    { name: 'Bureau', 'shared-users': 'unlimited', 'on-login': ':log info "bureau"' }
  ],
  schedulers: [{ name: '1-Heure', comment: 'Monitor Profile 1-Heure', disabled: 'false' }],
  users: ['a1', 'a2', 'a3'].map((name) => ({ name, profile: '1-Heure', comment: 'vc-demo' }))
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
