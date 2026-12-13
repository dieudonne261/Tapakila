// Faux routeur MikroTik pour essayer MikroDede sans matériel : npm run fake-router [port]
import { startFakeRouter } from '../src/main/routeros/testing/fake-router'

async function main(): Promise<void> {
  const router = await startFakeRouter({ port: Number(process.argv[2] ?? 8728) })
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
