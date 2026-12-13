import { beforeEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { AuditService } from '../audit/audit-service'
import { AuthService } from '../auth/auth-service'
import { AppError } from '../errors'
import { migratedDb } from '../testing/db'
import { fakeIpcMain, recordingLogger, TRUSTED } from '../testing/ipc'
import { createIpcRegistry, type IpcRegistry } from './registry'

let ipc: ReturnType<typeof fakeIpcMain>
let logger: ReturnType<typeof recordingLogger>
let unlocked: boolean
let reg: IpcRegistry

beforeEach(() => {
  ipc = fakeIpcMain()
  logger = recordingLogger()
  unlocked = true
  reg = createIpcRegistry({
    ipcMain: ipc.ipcMain,
    isUnlocked: () => unlocked,
    isTrustedSender: (url) => url === TRUSTED,
    logger
  })
})

test('renvoie un résultat ok', async () => {
  reg.handle('x:double', z.object({ n: z.number() }), (i) => i.n * 2)
  expect(await ipc.call('x:double', { n: 2 })).toEqual({ ok: true, value: 4 })
})

test('entrée invalide : INVALID_INPUT sans appeler le gestionnaire', async () => {
  const handler = vi.fn()
  reg.handle('x:h', z.object({ n: z.number() }), handler)
  expect(await ipc.call('x:h', { n: 'deux' })).toEqual({ ok: false, code: 'INVALID_INPUT', detail: 'n' })
  expect(handler).not.toHaveBeenCalled()
})

test('champ inconnu : son nom dans detail ; entrée hors objet : pas de detail', async () => {
  reg.handle('x:strict', z.strictObject({ n: z.number() }), () => 1)
  expect(await ipc.call('x:strict', { n: 1, extra: 'valeur' })).toEqual({ ok: false, code: 'INVALID_INPUT', detail: 'extra' })
  expect(await ipc.call('x:strict', 'texte')).toEqual({ ok: false, code: 'INVALID_INPUT' })
})

test('canal privé bloqué pendant le verrouillage, canal public permis', async () => {
  unlocked = false
  reg.handle('x:prive', null, () => 1)
  reg.handle('x:public', null, () => 2, { public: true })
  expect(await ipc.call('x:prive')).toEqual({ ok: false, code: 'LOCKED' })
  expect(await ipc.call('x:public')).toEqual({ ok: true, value: 2 })
})

test('AppError garde son code', async () => {
  reg.handle('x:dup', null, () => {
    throw new AppError('DUPLICATE_NAME')
  })
  expect(await ipc.call('x:dup')).toEqual({ ok: false, code: 'DUPLICATE_NAME' })
})

test('erreur imprévue : INTERNAL, journal sans les données envoyées', async () => {
  reg.handle('x:boom', z.object({ password: z.string() }), () => {
    throw new Error('boom')
  })
  expect(await ipc.call('x:boom', { password: 'secret-value' })).toEqual({ ok: false, code: 'INTERNAL' })
  expect(JSON.stringify(logger.calls)).toContain('x:boom')
  expect(JSON.stringify(logger.calls)).not.toContain('secret-value')
})

test('expéditeur non fiable ignoré', async () => {
  const handler = vi.fn()
  reg.handle('x:h', null, handler, { public: true })
  expect(await ipc.call('x:h', undefined, 'https://evil.example/')).toEqual({ ok: false, code: 'INTERNAL' })
  expect(handler).not.toHaveBeenCalled()
})

test('on : message sans réponse, bloqué si verrouillé ou non fiable', () => {
  const handler = vi.fn()
  reg.on('x:ping', handler)
  ipc.send('x:ping')
  ipc.send('x:ping', undefined, 'https://evil.example/')
  unlocked = false
  ipc.send('x:ping')
  expect(handler).toHaveBeenCalledTimes(1)
})

test('les appels IPC ne prolongent pas la session', async () => {
  const db = migratedDb()
  const auth = new AuthService(db, new AuditService(db))
  vi.useFakeTimers()
  await auth.setup({ managerName: 'Dede', password: 'motdepasse1' })
  const ipc2 = fakeIpcMain()
  const reg2 = createIpcRegistry({
    ipcMain: ipc2.ipcMain,
    isUnlocked: () => auth.isUnlocked(),
    isTrustedSender: (url) => url === TRUSTED,
    logger
  })
  reg2.handle('x:prive', null, () => 1)
  try {
    for (let elapsed = 30_000; elapsed < 600_000; elapsed += 30_000) {
      vi.advanceTimersByTime(30_000)
      expect(await ipc2.call('x:prive')).toEqual({ ok: true, value: 1 })
    }
    vi.advanceTimersByTime(31_000)
    expect(await ipc2.call('x:prive')).toEqual({ ok: false, code: 'LOCKED' })
  } finally {
    auth.lock()
    vi.useRealTimers()
  }
}, 20_000)
