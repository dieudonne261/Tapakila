import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { RouterInput } from '../../shared/api'
import { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import { fakeSecretBox } from '../secrets/testing'
import type { SecretBox } from '../secrets/secret-box'
import { migratedDb } from '../testing/db'
import type { OpenSession } from './router-connection'
import { RouterRepository } from './router-repository'
import { RouterService } from './router-service'
import { FakeSession, okRun } from './testing/fake-session'

const input: RouterInput = {
  name: 'Cyber 1',
  host: '192.168.88.1',
  port: 8728,
  useTls: false,
  username: 'admin',
  password: 'secret',
  hotspotName: 'Dede WiFi',
  currency: 'Ar'
}

let repo: RouterRepository
let audit: AuditService
let secrets: SecretBox
let open: ReturnType<typeof vi.fn<OpenSession>>
let svc: RouterService

function service(box: SecretBox = secrets): RouterService {
  svc = new RouterService({
    repo,
    secrets: box,
    audit,
    open,
    connectionOptions: { backoffMs: [50, 50, 50], healthMs: 60_000 }
  })
  return svc
}

beforeEach(() => {
  const db = migratedDb()
  repo = new RouterRepository(db)
  audit = new AuditService(db)
  secrets = fakeSecretBox()
  open = vi.fn<OpenSession>(async () => new FakeSession(okRun))
  service()
})

afterEach(async () => {
  await svc.stopAll()
})

const stateOf = (id: number): string | undefined => svc.statuses().find((s) => s.id === id)?.state

test('create chiffre le mot de passe et ne le renvoie jamais', () => {
  const view = svc.create(input)
  expect(view).not.toHaveProperty('password')
  expect(view).not.toHaveProperty('passwordEnc')
  expect(view).toMatchObject({ name: 'Cyber 1', host: '192.168.88.1', port: 8728, useTls: false, hotspotName: 'Dede WiFi' })
  const row = repo.get(view.id)!
  expect(row.passwordEnc.toString('utf8')).not.toContain('secret')
  expect(secrets.decrypt(row.passwordEnc)).toBe('secret')
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.create', detail: 'Cyber 1 (192.168.88.1:8728)' })
})

test('create démarre la connexion du routeur', async () => {
  const view = svc.create(input)
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
  expect(open).toHaveBeenCalledWith({ id: view.id, host: '192.168.88.1', port: 8728, useTls: false, username: 'admin', password: 'secret' })
})

test('les changements d\'état sont relayés', async () => {
  const onStatus = vi.fn()
  svc.on('status', onStatus)
  const view = svc.create(input)
  await vi.waitFor(() => expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ id: view.id, state: 'online' })))
})

test('nom déjà pris, casse ignorée → DUPLICATE_NAME', () => {
  svc.create(input)
  expect(() => svc.create({ ...input, name: 'cyber 1' })).toThrow(expect.objectContaining({ code: 'DUPLICATE_NAME' }))
  expect(svc.statuses()).toHaveLength(1)
})

test("update avec password null garde l'ancien mot de passe", () => {
  const view = svc.create(input)
  const updated = svc.update({ ...input, id: view.id, password: null, host: '192.168.88.2' })
  expect(updated.host).toBe('192.168.88.2')
  expect(secrets.decrypt(repo.get(view.id)!.passwordEnc)).toBe('secret')
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.update', detail: 'Cyber 1 (192.168.88.2:8728)' })
})

test("update avec password '' enregistre un mot de passe vide", () => {
  const view = svc.create(input)
  svc.update({ ...input, id: view.id, password: '' })
  expect(secrets.decrypt(repo.get(view.id)!.passwordEnc)).toBe('')
})

test('update relance la connexion avec la nouvelle adresse', async () => {
  const view = svc.create(input)
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
  svc.update({ ...input, id: view.id, password: null, host: '192.168.88.2' })
  await vi.waitFor(() => expect(open).toHaveBeenLastCalledWith(expect.objectContaining({ host: '192.168.88.2', password: 'secret' })))
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
  expect(svc.statuses()).toHaveLength(1)
})

test('update ou remove d\'un id inconnu → NOT_FOUND', async () => {
  expect(() => svc.update({ ...input, id: 99, password: null })).toThrow(expect.objectContaining({ code: 'NOT_FOUND' }))
  await expect(svc.remove(99)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  expect(() => svc.reconnect(99)).toThrow(expect.objectContaining({ code: 'NOT_FOUND' }))
})

test('remove arrête la connexion et supprime', async () => {
  const view = svc.create(input)
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
  await svc.remove(view.id)
  expect(svc.list()).toEqual([])
  expect(svc.statuses()).toEqual([])
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.delete', detail: 'Cyber 1' })
  await expect(svc.remove(view.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
})

test('test avec password null utilise le mot de passe enregistré', async () => {
  const view = svc.create(input)
  const session = new FakeSession(okRun)
  const close = vi.spyOn(session, 'close')
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
  open.mockResolvedValueOnce(session)
  expect(
    await svc.test({ id: view.id, host: input.host, port: 8728, useTls: false, username: 'admin', password: null })
  ).toEqual({ identity: 'R1', version: '6.49.18', board: 'hAP', unlock: null })
  expect(open).toHaveBeenLastCalledWith(expect.objectContaining({ password: 'secret' }))
  expect(close).toHaveBeenCalled()
})

test('test avec un mot de passe saisi, sans routeur enregistré', async () => {
  await svc.test({ id: null, host: '10.0.0.9', port: 8729, useTls: true, username: 'api', password: 'saisi' })
  expect(open).toHaveBeenLastCalledWith({ id: 0, host: '10.0.0.9', port: 8729, useTls: true, username: 'api', password: 'saisi' })
})

test('test sans id ni mot de passe → INVALID_INPUT', async () => {
  await expect(
    svc.test({ id: null, host: input.host, port: 8728, useTls: false, username: 'admin', password: null })
  ).rejects.toMatchObject({ code: 'INVALID_INPUT' })
  expect(open).not.toHaveBeenCalled()
})

test('test : erreur du routeur transmise, session fermée', async () => {
  const session = new FakeSession(async () => {
    throw new AppError('ROUTER_TIMEOUT')
  })
  const close = vi.spyOn(session, 'close')
  open.mockResolvedValueOnce(session)
  await expect(
    svc.test({ id: null, host: input.host, port: 8728, useTls: false, username: 'admin', password: 'x' })
  ).rejects.toMatchObject({ code: 'ROUTER_TIMEOUT' })
  expect(close).toHaveBeenCalled()
})

test('un routeur éteint ne gêne pas les autres et réessaie seul', async () => {
  open.mockImplementation(async (t) => {
    if (t.host === '10.0.0.1') throw new AppError('ROUTER_UNREACHABLE')
    return new FakeSession(okRun)
  })
  const a = svc.create({ ...input, name: 'A', host: '10.0.0.1' })
  const b = svc.create({ ...input, name: 'B' })
  await vi.waitFor(() => {
    expect(stateOf(a.id)).toBe('offline')
    expect(stateOf(b.id)).toBe('online')
  })
  await vi.waitFor(() => expect(open.mock.calls.filter(([t]) => t.host === '10.0.0.1').length).toBeGreaterThanOrEqual(3))
  expect(open.mock.calls.filter(([t]) => t.host === '192.168.88.1')).toHaveLength(1)
})

test("le mot de passe n'apparaît ni dans les vues ni dans l'audit", async () => {
  const view = svc.create(input)
  svc.update({ ...input, id: view.id, password: 'autre-secret' })
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
  const dump = JSON.stringify([svc.list(), svc.statuses(), audit.recent(10)])
  expect(dump).not.toContain('secret')
})

test('startAll démarre chaque routeur enregistré', async () => {
  repo.insert({ ...input, name: 'R-a', passwordEnc: secrets.encrypt('a') })
  repo.insert({ ...input, name: 'R-b', host: '10.0.0.2', passwordEnc: secrets.encrypt('b') })
  svc.startAll()
  svc.startAll()
  await vi.waitFor(() => expect(svc.statuses().map((s) => s.state)).toEqual(['online', 'online']))
  expect(open).toHaveBeenCalledTimes(2)
  expect(open.mock.calls.map(([t]) => t.password).sort()).toEqual(['a', 'b'])
})

test('mot de passe enregistré illisible : hors ligne en ROUTER_AUTH_FAILED, sans tentative de connexion', async () => {
  repo.insert({ ...input, passwordEnc: Buffer.from('illisible') })
  svc.startAll()
  await vi.waitFor(() => expect(svc.statuses()[0]).toMatchObject({ state: 'offline', lastError: 'ROUTER_AUTH_FAILED' }))
  expect(open).not.toHaveBeenCalled()
})

test('reconnect relance une connexion hors ligne', async () => {
  open.mockRejectedValue(new AppError('ROUTER_UNREACHABLE'))
  const view = svc.create(input)
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('offline'))
  open.mockResolvedValue(new FakeSession(okRun))
  svc.reconnect(view.id)
  await vi.waitFor(() => expect(stateOf(view.id)).toBe('online'))
})
