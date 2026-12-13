import { createServer, type Server, type Socket } from 'node:net'
import { afterEach, expect, test, vi } from 'vitest'
import { openSession, type RouterOsSession } from './client'
import { startFakeRouter, type FakeRouter, type FakeRouterOptions } from './testing/fake-router'

const cleanup: Array<() => unknown> = []
afterEach(async () => {
  for (const fn of cleanup.splice(0)) await fn()
})

async function fakeRouter(opts?: FakeRouterOptions): Promise<FakeRouter> {
  const fake = await startFakeRouter(opts)
  cleanup.push(() => fake.close())
  return fake
}

async function session(fake: FakeRouter, password = ''): Promise<RouterOsSession> {
  const s = await openSession({ host: '127.0.0.1', port: fake.port, tls: false, username: 'admin', password })
  cleanup.push(() => s.close())
  return s
}

test("ouvre une session (≥ 6.43) et lit l'identité", async () => {
  const fake = await fakeRouter({ identity: 'Cyber-1' })
  const s = await session(fake)
  expect(await s.run('/system/identity/print')).toEqual([{ name: 'Cyber-1' }])
  expect(fake.received[0]?.slice(0, 3)).toEqual(['/login', '=name=admin', '=password='])
})

test('mot de passe spécial (≥ 6.43)', async () => {
  const fake = await fakeRouter({ password: 'p@ss=wörd' })
  await expect(session(fake, 'p@ss=wörd')).resolves.toBeDefined()
})

test('ouvre une session par défi MD5 (< 6.43) avec un mot de passe spécial', async () => {
  const fake = await fakeRouter({ legacyLogin: true, password: 'p@ss=wörd' })
  const s = await session(fake, 'p@ss=wörd')
  expect(await s.run('/system/identity/print')).toEqual([{ name: 'MikroTik' }])
  expect(fake.received[1]?.[2]).toMatch(/^=response=00[0-9a-f]{32}$/)
})

test('défi MD5 : mauvais mot de passe → ROUTER_AUTH_FAILED', async () => {
  const fake = await fakeRouter({ legacyLogin: true, password: 'bon' })
  await expect(session(fake, 'mauvais')).rejects.toMatchObject({ code: 'ROUTER_AUTH_FAILED' })
})

test('mot de passe refusé → ROUTER_AUTH_FAILED, connexion fermée', async () => {
  const fake = await fakeRouter({ password: 'bon' })
  await expect(session(fake, 'mauvais')).rejects.toMatchObject({ code: 'ROUTER_AUTH_FAILED' })
  await vi.waitFor(() => expect(fake.connections()).toBe(0))
})

test('port fermé → ROUTER_UNREACHABLE', async () => {
  const fake = await startFakeRouter()
  const port = fake.port
  await fake.close()
  await expect(
    openSession({ host: '127.0.0.1', port, tls: false, username: 'admin', password: '' })
  ).rejects.toMatchObject({ code: 'ROUTER_UNREACHABLE' })
})

test('routeur muet au login → ROUTER_TIMEOUT', async () => {
  const fake = await fakeRouter({ handlers: { '/login': () => 'silent' } })
  const started = Date.now()
  await expect(
    openSession({ host: '127.0.0.1', port: fake.port, tls: false, username: 'admin', password: '', timeoutMs: 200 })
  ).rejects.toMatchObject({ code: 'ROUTER_TIMEOUT' })
  expect(Date.now() - started).toBeLessThan(2000)
})

test('commande sans réponse → ROUTER_TIMEOUT, la session reste utilisable', async () => {
  const fake = await fakeRouter()
  const s = await session(fake)
  await expect(s.run('/silent', {}, { timeoutMs: 200 })).rejects.toMatchObject({ code: 'ROUTER_TIMEOUT' })
  expect(await s.run('/system/identity/print')).toHaveLength(1)
})

test('!trap → ROUTER_TRAP avec le message du routeur', async () => {
  const fake = await fakeRouter()
  const s = await session(fake)
  await expect(s.run('/fail')).rejects.toMatchObject({ code: 'ROUTER_TRAP', detail: 'no such command' })
  expect(await s.run('/system/identity/print')).toHaveLength(1)
})

test('!empty → liste vide', async () => {
  const fake = await fakeRouter()
  const s = await session(fake)
  expect(await s.run('/nothing')).toEqual([])
})

test('plusieurs lignes !re', async () => {
  const fake = await fakeRouter({
    handlers: { '/ip/hotspot/user/print': () => [['!re', '=name=a'], ['!re', '=name=b', '=comment=x=y'], ['!done']] }
  })
  const s = await session(fake)
  expect(await s.run('/ip/hotspot/user/print')).toEqual([{ name: 'a' }, { name: 'b', comment: 'x=y' }])
})

test('paramètres, requête et étiquette envoyés', async () => {
  const fake = await fakeRouter({ handlers: { '/ip/hotspot/user/add': () => [['!done', '=ret=*1']] } })
  const s = await session(fake)
  await s.run('/ip/hotspot/user/add', { name: 'abc', disabled: false, 'limit-uptime': '1h', 'limit-bytes-total': 0 })
  expect(fake.received.at(-1)).toEqual([
    '/ip/hotspot/user/add',
    '=name=abc',
    '=disabled=no',
    '=limit-uptime=1h',
    '=limit-bytes-total=0',
    expect.stringMatching(/^\.tag=\d+$/)
  ])
  await s.run('/system/identity/print', {}, { query: ['?name=x'] })
  expect(fake.received.at(-1)).toEqual(['/system/identity/print', '?name=x', expect.stringMatching(/^\.tag=\d+$/)])
})

test('commandes simultanées : chacune reçoit sa réponse', async () => {
  const fake = await fakeRouter({ identity: 'R1' })
  const s = await session(fake)
  const [a, b, c] = await Promise.all([
    s.run('/system/identity/print'),
    s.run('/nothing'),
    s.run('/system/resource/print')
  ])
  expect(a).toEqual([{ name: 'R1' }])
  expect(b).toEqual([])
  expect(c).toEqual([{ version: '6.49.18 (long-term)', 'board-name': 'hAP ac2' }])
})

test('coupure : commandes en cours rejetées, close émis une fois', async () => {
  const fake = await fakeRouter()
  const s = await session(fake)
  const onClose = vi.fn()
  s.on('close', onClose)
  const pending = s.run('/silent', {}, { timeoutMs: 5000 })
  fake.dropAll()
  await expect(pending).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  expect(s.closed).toBe(true)
  await expect(s.run('/system/identity/print')).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
})

test('!fatal : tout est rejeté en ROUTER_OFFLINE', async () => {
  const fake = await fakeRouter({ handlers: { '/quit': () => [['!fatal', 'session terminated on request']] } })
  const s = await session(fake)
  const onClose = vi.fn()
  s.on('close', onClose)
  const pending = s.run('/silent', {}, { timeoutMs: 5000 })
  await expect(s.run('/quit')).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  await expect(pending).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  expect(s.closed).toBe(true)
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
})

test('close() volontaire : close émis sans erreur', async () => {
  const fake = await fakeRouter()
  const s = await session(fake)
  const onClose = vi.fn()
  s.on('close', onClose)
  s.close()
  s.close()
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  expect(onClose).toHaveBeenCalledWith(undefined)
})

function rawServer(onConnection: (socket: Socket) => void): Promise<{ port: number; server: Server }> {
  return new Promise((resolve) => {
    const server = createServer(onConnection)
    server.listen(0, '127.0.0.1', () => {
      cleanup.push(() => new Promise((r) => server.close(r)))
      resolve({ port: (server.address() as { port: number }).port, server })
    })
  })
}

test('SSL demandé, service sans certificat qui coupe → ROUTER_TLS_FAILED', async () => {
  const { port } = await rawServer((socket) => socket.destroy())
  await expect(
    openSession({ host: '127.0.0.1', port, tls: true, username: 'admin', password: '', timeoutMs: 1000 })
  ).rejects.toMatchObject({ code: 'ROUTER_TLS_FAILED' })
})

test('SSL demandé sur le port API classique (aucune poignée de main) → ROUTER_TLS_FAILED', async () => {
  const fake = await fakeRouter()
  await expect(
    openSession({ host: '127.0.0.1', port: fake.port, tls: true, username: 'admin', password: '', timeoutMs: 300 })
  ).rejects.toMatchObject({ code: 'ROUTER_TLS_FAILED' })
})

test("autre service sur ce port (Winbox, SSH) qui coupe pendant la connexion → ROUTER_UNREACHABLE", async () => {
  const { port } = await rawServer((socket) => socket.once('data', () => socket.destroy()))
  await expect(
    openSession({ host: '127.0.0.1', port, tls: false, username: 'admin', password: '', timeoutMs: 1000 })
  ).rejects.toMatchObject({ code: 'ROUTER_UNREACHABLE' })
})
