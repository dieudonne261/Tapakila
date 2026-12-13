import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { RouterStatus } from '../../shared/api'
import { AppError } from '../errors'
import type { Params, Row } from '../routeros/client'
import { probe, RouterConnection, type ConnectionTarget, type OpenSession } from './router-connection'
import { FakeSession, okRun } from './testing/fake-session'

const target: ConnectionTarget = { id: 7, host: '10.0.0.1', port: 8728, useTls: false, username: 'admin', password: '' }

let connection: RouterConnection | null = null

function connect(open: OpenSession, opts?: ConstructorParameters<typeof RouterConnection>[2]): RouterConnection {
  connection = new RouterConnection(target, open, opts)
  return connection
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-13T08:00:00Z'))
})

afterEach(async () => {
  await connection?.stop()
  connection = null
  vi.useRealTimers()
})

test('probe lit identité, version et carte', async () => {
  expect(await probe(new FakeSession(okRun))).toEqual({ identity: 'R1', version: '6.49.18', board: 'hAP' })
})

test('passe en ligne et retient identité et version', async () => {
  const c = connect(async () => new FakeSession(okRun))
  const statuses: RouterStatus[] = []
  c.on('status', (s: RouterStatus) => statuses.push(s))
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  expect(c.status()).toEqual({
    id: 7,
    state: 'online',
    lastSeenAt: '2026-12-13T08:00:00.000Z',
    lastError: null,
    nextRetryAt: null,
    identity: 'R1',
    version: '6.49.18'
  })
  expect(statuses.map((s) => s.state)).toEqual(['connecting', 'online'])
})

test('réessaie après 5 s, 15 s, puis toutes les 60 s', async () => {
  const open = vi.fn<OpenSession>().mockRejectedValue(new AppError('ROUTER_UNREACHABLE'))
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  expect(c.status()).toMatchObject({
    state: 'offline',
    lastError: 'ROUTER_UNREACHABLE',
    nextRetryAt: '2026-12-13T08:00:05.000Z'
  })
  await vi.advanceTimersByTimeAsync(4_999)
  expect(open).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(open).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(15_000)
  expect(open).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(open).toHaveBeenCalledTimes(4)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(open).toHaveBeenCalledTimes(5)
})

test('une erreur imprévue à la connexion compte comme injoignable', async () => {
  const c = connect(vi.fn<OpenSession>().mockRejectedValue(new Error('boom')))
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  expect(c.status()).toMatchObject({ state: 'offline', lastError: 'ROUTER_UNREACHABLE' })
})

test('le délai repart de 5 s après une connexion réussie', async () => {
  const sessions: FakeSession[] = []
  const open = vi
    .fn<OpenSession>()
    .mockRejectedValueOnce(new AppError('ROUTER_UNREACHABLE'))
    .mockRejectedValueOnce(new AppError('ROUTER_UNREACHABLE'))
    .mockImplementation(async () => {
      const s = new FakeSession(okRun)
      sessions.push(s)
      return s
    })
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(5_000 + 15_000)
  expect(c.status().state).toBe('online')
  expect(open).toHaveBeenCalledTimes(3)
  sessions[0]!.drop()
  expect(c.status()).toMatchObject({ state: 'offline', lastError: 'ROUTER_OFFLINE' })
  await vi.advanceTimersByTimeAsync(4_999)
  expect(open).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(1)
  expect(open).toHaveBeenCalledTimes(4)
  expect(c.status().state).toBe('online')
})

test("une commande à la fois, dans l'ordre", async () => {
  const first = deferred<Row[]>()
  const calls: string[] = []
  const session = new FakeSession(async (command: string, params?: Params) => {
    if (command.startsWith('/system/')) return okRun(command, params)
    calls.push(command)
    if (command === '/un') return first.promise
    return [{ ok: command }]
  })
  const c = connect(async () => session)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  const p1 = c.run('/un')
  const p2 = c.run('/deux')
  const p3 = c.run('/trois')
  await vi.advanceTimersByTimeAsync(0)
  expect(calls).toEqual(['/un'])
  first.resolve([{ ok: '/un' }])
  expect(await p1).toEqual([{ ok: '/un' }])
  expect(await p2).toEqual([{ ok: '/deux' }])
  expect(await p3).toEqual([{ ok: '/trois' }])
  expect(calls).toEqual(['/un', '/deux', '/trois'])
})

test('le délai de 5 s est transmis à chaque commande', async () => {
  const session = new FakeSession(okRun)
  const spy = vi.spyOn(session, 'run')
  const c = connect(async () => session)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  await c.run('/ip/hotspot/user/print', { detail: true })
  expect(spy).toHaveBeenLastCalledWith('/ip/hotspot/user/print', { detail: true }, { timeoutMs: 5000 })
})

test('hors ligne : rejet immédiat ROUTER_OFFLINE', async () => {
  const c = connect(vi.fn<OpenSession>().mockRejectedValue(new AppError('ROUTER_UNREACHABLE')))
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  await expect(c.run('/system/identity/print')).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
})

test('un délai dépassé ferme la session et relance la connexion', async () => {
  const session = new FakeSession(async (command: string, params?: Params) => {
    if (command === '/lent') throw new AppError('ROUTER_TIMEOUT', command)
    return okRun(command, params)
  })
  const close = vi.spyOn(session, 'close')
  const open = vi.fn<OpenSession>().mockResolvedValue(session)
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  await expect(c.run('/lent')).rejects.toMatchObject({ code: 'ROUTER_TIMEOUT' })
  expect(close).toHaveBeenCalled()
  expect(c.status()).toMatchObject({ state: 'offline', lastError: 'ROUTER_TIMEOUT' })
  open.mockResolvedValue(new FakeSession(okRun))
  await vi.advanceTimersByTimeAsync(5_000)
  expect(open).toHaveBeenCalledTimes(2)
  expect(c.status().state).toBe('online')
})

test('les commandes en attente derrière une coupure sont rejetées', async () => {
  const first = deferred<Row[]>()
  const session = new FakeSession(async (command: string, params?: Params) => {
    if (command === '/un') return first.promise
    return okRun(command, params)
  })
  const c = connect(async () => session)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  const p1 = c.run('/un')
  const p2 = c.run('/deux')
  first.reject(new AppError('ROUTER_OFFLINE'))
  await expect(p1).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  await expect(p2).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
})

test('une erreur !trap garde la session ouverte', async () => {
  const session = new FakeSession(async (command: string, params?: Params) => {
    if (command === '/fail') throw new AppError('ROUTER_TRAP', 'no such command')
    return okRun(command, params)
  })
  const close = vi.spyOn(session, 'close')
  const c = connect(async () => session)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  await expect(c.run('/fail')).rejects.toMatchObject({ code: 'ROUTER_TRAP' })
  expect(c.status().state).toBe('online')
  expect(close).not.toHaveBeenCalled()
  expect(await c.run('/system/identity/print')).toEqual([{ name: 'R1' }])
})

test('coupure de la session → hors ligne puis reconnexion', async () => {
  const first = new FakeSession(okRun)
  const open = vi.fn<OpenSession>().mockResolvedValueOnce(first).mockResolvedValue(new FakeSession(okRun))
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  first.drop()
  expect(c.status()).toMatchObject({ state: 'offline', nextRetryAt: '2026-12-13T08:00:05.000Z' })
  await vi.advanceTimersByTimeAsync(5_000)
  expect(c.status().state).toBe('online')
})

test('contrôle de santé toutes les 30 s', async () => {
  const session = new FakeSession(okRun)
  const spy = vi.spyOn(session, 'run')
  const c = connect(async () => session)
  const statuses: RouterStatus[] = []
  c.on('status', (s: RouterStatus) => statuses.push(s))
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  const before = spy.mock.calls.filter(([cmd]) => cmd === '/system/identity/print').length
  await vi.advanceTimersByTimeAsync(30_000)
  expect(spy.mock.calls.filter(([cmd]) => cmd === '/system/identity/print').length).toBe(before + 1)
  expect(c.status().lastSeenAt).toBe('2026-12-13T08:00:30.000Z')
  expect(statuses.at(-1)?.lastSeenAt).toBe('2026-12-13T08:00:30.000Z')
})

test('contrôle de santé sans réponse : hors ligne', async () => {
  let healthy = true
  const session = new FakeSession(async (command: string, params?: Params) => {
    if (!healthy) throw new AppError('ROUTER_TIMEOUT', command)
    return okRun(command, params)
  })
  const c = connect(vi.fn<OpenSession>().mockResolvedValueOnce(session).mockRejectedValue(new AppError('ROUTER_UNREACHABLE')))
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  healthy = false
  await vi.advanceTimersByTimeAsync(30_000)
  expect(c.status()).toMatchObject({ state: 'offline', lastError: 'ROUTER_TIMEOUT' })
})

test('stop annule les tentatives', async () => {
  const open = vi.fn<OpenSession>().mockRejectedValue(new AppError('ROUTER_UNREACHABLE'))
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  await c.stop()
  await vi.advanceTimersByTimeAsync(120_000)
  expect(open).toHaveBeenCalledTimes(1)
  expect(c.status()).toMatchObject({ state: 'offline', nextRetryAt: null })
})

test('stop pendant une tentative : la session ouverte en retard est fermée', async () => {
  const pending = deferred<FakeSession>()
  const late = new FakeSession(okRun)
  const close = vi.spyOn(late, 'close')
  const c = connect(() => pending.promise)
  c.start()
  await c.stop()
  pending.resolve(late)
  await vi.advanceTimersByTimeAsync(0)
  expect(close).toHaveBeenCalled()
  expect(c.status().state).toBe('offline')
})

test('stop ferme la session ouverte', async () => {
  const session = new FakeSession(okRun)
  const close = vi.spyOn(session, 'close')
  const c = connect(async () => session)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  await c.stop()
  expect(close).toHaveBeenCalled()
  await expect(c.run('/system/identity/print')).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
})

test('reconnectNow remet le compteur à zéro et tente aussitôt', async () => {
  const open = vi.fn<OpenSession>().mockRejectedValue(new AppError('ROUTER_UNREACHABLE'))
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(5_000 + 15_000)
  expect(open).toHaveBeenCalledTimes(3)
  c.reconnectNow()
  await vi.advanceTimersByTimeAsync(0)
  expect(open).toHaveBeenCalledTimes(4)
  expect(c.status().nextRetryAt).toBe('2026-12-13T08:00:25.000Z')
  await vi.advanceTimersByTimeAsync(5_000)
  expect(open).toHaveBeenCalledTimes(5)
})

test('mot de passe refusé : aucune nouvelle tentative automatique, Reconnecter réessaie', async () => {
  const open = vi.fn<OpenSession>().mockRejectedValue(new AppError('ROUTER_AUTH_FAILED'))
  const c = connect(open)
  c.start()
  await vi.advanceTimersByTimeAsync(0)
  expect(c.status()).toMatchObject({ state: 'offline', lastError: 'ROUTER_AUTH_FAILED', nextRetryAt: null })
  await vi.advanceTimersByTimeAsync(120_000)
  expect(open).toHaveBeenCalledTimes(1)
  c.reconnectNow()
  await vi.advanceTimersByTimeAsync(0)
  expect(open).toHaveBeenCalledTimes(2)
})
