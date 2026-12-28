import { beforeEach, expect, test, vi } from 'vitest'
import type { ThemeMode } from '../../shared/api'
import { INVOKE, SEND } from '../../shared/channels'
import { AuditService } from '../audit/audit-service'
import { AuthService } from '../auth/auth-service'
import { nullLogger } from '../logger'
import { ProfileService } from '../profiles/profile-service'
import { createFakeHotspot } from '../routeros/testing/fake-hotspot'
import { RouterRepository } from '../routers/router-repository'
import { RouterService } from '../routers/router-service'
import { FakeSession, okRun } from '../routers/testing/fake-session'
import { fakeSecretBox } from '../secrets/testing'
import { SettingsService } from '../settings/settings-service'
import { migratedDb } from '../testing/db'
import { fakeIpcMain, TRUSTED } from '../testing/ipc'
import { registerIpc } from './handlers'
import { createIpcRegistry } from './registry'

let ipc: ReturnType<typeof fakeIpcMain>
let unlocked: boolean
let applyMica: ReturnType<typeof vi.fn<(on: boolean) => void>>
let applyTheme: ReturnType<typeof vi.fn<(theme: ThemeMode) => void>>
let quit: ReturnType<typeof vi.fn<() => void>>

function setup(micaSupported: boolean): void {
  const reg = createIpcRegistry({
    ipcMain: ipc.ipcMain,
    isUnlocked: () => unlocked,
    isTrustedSender: (url) => url === TRUSTED,
    logger: nullLogger
  })
  registerIpc(reg, {
    appInfo: { version: '0.1.0', micaSupported },
    settings: new SettingsService(migratedDb()),
    applyMica,
    applyTheme,
    quit
  })
}

beforeEach(() => {
  ipc = fakeIpcMain()
  unlocked = true
  applyMica = vi.fn<(on: boolean) => void>()
  applyTheme = vi.fn<(theme: ThemeMode) => void>()
  quit = vi.fn<() => void>()
})

test('settings:set enregistre puis applique Mica', async () => {
  setup(true)
  expect(await ipc.call(INVOKE.settingsSet, { mica: false, businessName: '  Cyber Soa ', currency: ' € ' })).toEqual({
    ok: true,
    value: { mica: false, businessName: 'Cyber Soa', currency: '€', theme: 'system', ticketContact: '', seenVersion: '' }
  })
  expect(applyMica).toHaveBeenLastCalledWith(false)
  await ipc.call(INVOKE.settingsSet, { mica: true })
  expect(applyMica).toHaveBeenLastCalledWith(true)
})

test('settings:set enregistre puis applique le thème', async () => {
  setup(true)
  expect(await ipc.call(INVOKE.settingsSet, { theme: 'dark' })).toMatchObject({ ok: true, value: { theme: 'dark' } })
  expect(applyTheme).toHaveBeenLastCalledWith('dark')
  expect(await ipc.call(INVOKE.settingsSet, { theme: 'bleu' })).toMatchObject({ ok: false, code: 'INVALID_INPUT' })
  expect(applyTheme).toHaveBeenCalledTimes(1)
})

test('app:quit ferme l’application, même session verrouillée', async () => {
  setup(true)
  unlocked = false
  expect(await ipc.call(INVOKE.appQuit)).toEqual({ ok: true, value: undefined })
  expect(quit).toHaveBeenCalledTimes(1)
})

test('Mica reste coupé si Windows ne le permet pas', async () => {
  setup(false)
  await ipc.call(INVOKE.settingsSet, { mica: true })
  expect(applyMica).toHaveBeenLastCalledWith(false)
})

test('session verrouillée : infos et réglages lisibles, modification refusée', async () => {
  setup(true)
  unlocked = false
  expect(await ipc.call(INVOKE.appInfo)).toEqual({ ok: true, value: { version: '0.1.0', micaSupported: true } })
  expect(await ipc.call(INVOKE.settingsGet)).toEqual({
    ok: true,
    value: { mica: true, businessName: '', currency: '', theme: 'system', ticketContact: '', seenVersion: '' }
  })
  expect(await ipc.call(INVOKE.settingsSet, { mica: false })).toEqual({ ok: false, code: 'LOCKED' })
  expect(applyMica).not.toHaveBeenCalled()
})

test('canaux du compte gérant : création publique, activité, verrouillage', async () => {
  const db = migratedDb()
  const auth = new AuthService(db, new AuditService(db))
  const reset = vi.fn<() => void>()
  const reg = createIpcRegistry({
    ipcMain: ipc.ipcMain,
    isUnlocked: () => auth.isUnlocked(),
    isTrustedSender: (url) => url === TRUSTED,
    logger: nullLogger
  })
  registerIpc(reg, {
    appInfo: { version: '0.1.0', micaSupported: true },
    settings: new SettingsService(db),
    applyMica,
    applyTheme,
    quit,
    saveCopy: async () => true,
    reset,
    auth
  })
  vi.useFakeTimers()
  try {
    expect(await ipc.call(INVOKE.authState)).toMatchObject({ ok: true, value: { hasAccount: false } })
    expect(await ipc.call(INVOKE.authSetup, { managerName: ' Dede ', password: 'court' })).toEqual({
      ok: false,
      code: 'INVALID_INPUT',
      detail: 'password'
    })
    expect(await ipc.call(INVOKE.authSetup, { managerName: ' Dede ', password: 'motdepasse1' })).toMatchObject({
      ok: true,
      value: { unlocked: true, managerName: 'Dede' }
    })
    vi.advanceTimersByTime(590_000)
    ipc.send(SEND.authActivity)
    vi.advanceTimersByTime(590_000)
    expect(auth.isUnlocked()).toBe(true)
    expect(await ipc.call(INVOKE.authLock)).toMatchObject({ ok: true, value: { unlocked: false } })
    expect(await ipc.call(INVOKE.authChangePassword, { current: 'motdepasse1', next: 'nouveau-mdp' })).toEqual({
      ok: false,
      code: 'LOCKED'
    })
    expect(await ipc.call(INVOKE.authLogin, { password: 'faux' })).toEqual({ ok: false, code: 'BAD_PASSWORD' })
    // Session verrouillée : ni copie, ni réinitialisation, même avec le bon mot de passe.
    expect(await ipc.call(INVOKE.appSaveCopy)).toEqual({ ok: false, code: 'LOCKED' })
    expect(await ipc.call(INVOKE.appReset, { password: 'motdepasse1' })).toEqual({ ok: false, code: 'LOCKED' })
    expect(await ipc.call(INVOKE.authLogin, { password: 'motdepasse1' })).toMatchObject({
      ok: true,
      value: { unlocked: true }
    })
    expect(await ipc.call(INVOKE.appReset, { password: 'faux' })).toEqual({ ok: false, code: 'BAD_PASSWORD' })
    expect(reset).not.toHaveBeenCalled()
    expect(await ipc.call(INVOKE.appReset, { password: 'motdepasse1' })).toMatchObject({ ok: true })
    expect(reset).toHaveBeenCalledOnce()
  } finally {
    auth.lock()
    vi.useRealTimers()
  }
}, 30_000)

test('canaux des routeurs : privés, validés, sans mot de passe en sortie', async () => {
  const db = migratedDb()
  const routers = new RouterService({
    repo: new RouterRepository(db),
    secrets: fakeSecretBox(),
    audit: new AuditService(db),
    open: async () => new FakeSession(okRun)
  })
  const reg = createIpcRegistry({
    ipcMain: ipc.ipcMain,
    isUnlocked: () => unlocked,
    isTrustedSender: (url) => url === TRUSTED,
    logger: nullLogger
  })
  registerIpc(reg, {
    appInfo: { version: '0.1.0', micaSupported: true },
    settings: new SettingsService(db),
    applyMica,
    applyTheme,
    quit,
    routers
  })
  const input = {
    name: 'Cyber 1',
    host: '192.168.88.1',
    port: 8728,
    useTls: false,
    username: 'admin',
    password: 'secret',
    hotspotName: '',
    currency: 'Ar'
  }
  try {
    const created = (await ipc.call(INVOKE.routersCreate, input)) as { ok: true; value: { id: number } }
    expect(created).toMatchObject({ ok: true, value: { name: 'Cyber 1' } })
    expect(JSON.stringify(await ipc.call(INVOKE.routersList))).not.toContain('secret')
    expect(await ipc.call(INVOKE.routersCreate, { ...input, port: 0 })).toEqual({
      ok: false,
      code: 'INVALID_INPUT',
      detail: 'port'
    })
    expect(await ipc.call(INVOKE.routersCreate, { ...input, name: 'CYBER 1' })).toEqual({
      ok: false,
      code: 'DUPLICATE_NAME'
    })
    await vi.waitFor(async () =>
      expect(await ipc.call(INVOKE.routersStatuses)).toMatchObject({ ok: true, value: [{ state: 'online' }] })
    )
    expect(
      await ipc.call(INVOKE.routersTest, {
        id: created.value.id,
        host: '192.168.88.1',
        port: 8728,
        useTls: false,
        username: 'admin',
        password: null
      })
    ).toEqual({
      ok: true,
      value: { identity: 'R1', version: '6.49.18', board: 'hAP', unlock: null }
    })
    expect(
      await ipc.call(INVOKE.routersUpdate, { ...input, id: created.value.id, password: null, host: '10.0.0.2' })
    ).toMatchObject({
      ok: true,
      value: { host: '10.0.0.2' }
    })
    expect(await ipc.call(INVOKE.routersReconnect, { id: created.value.id })).toEqual({ ok: true, value: undefined })
    unlocked = false
    expect(await ipc.call(INVOKE.routersList)).toEqual({ ok: false, code: 'LOCKED' })
    unlocked = true
    expect(await ipc.call(INVOKE.routersRemove, { id: created.value.id })).toEqual({ ok: true, value: undefined })
    expect(await ipc.call(INVOKE.routersRemove, { id: created.value.id })).toEqual({ ok: false, code: 'NOT_FOUND' })
  } finally {
    await routers.stopAll()
  }
})

test('profiles:* : session exigée, entrées vérifiées, routeur inconnu signalé', async () => {
  const hotspot = createFakeHotspot()
  const reg = createIpcRegistry({
    ipcMain: ipc.ipcMain,
    isUnlocked: () => unlocked,
    isTrustedSender: (url) => url === TRUSTED,
    logger: nullLogger
  })
  const db = migratedDb()
  registerIpc(reg, {
    appInfo: { version: '0.1.0', micaSupported: true },
    settings: new SettingsService(db),
    applyMica,
    applyTheme,
    quit,
    profiles: new ProfileService({
      audit: new AuditService(db),
      routers: { list: () => [{ id: 1, name: 'Cyber 1' }], connection: () => hotspot }
    })
  })
  const profile = {
    name: '1-Jour', rateLimit: '1M/2M', sharedUsers: 1, expire: 'remove', validity: '1d', price: 1500, lockMac: false
  }
  expect(await ipc.call(INVOKE.profilesCreate, { routerId: 1, profile })).toMatchObject({ ok: true, value: { name: '1-Jour' } })
  expect(await ipc.call(INVOKE.profilesList, { routerId: 1 })).toMatchObject({ ok: true })
  expect(
    await ipc.call(INVOKE.profilesCreate, { routerId: 1, profile: { ...profile, name: 'a"; /system reset' } })
  ).toEqual({ ok: false, code: 'INVALID_INPUT', detail: 'profile.name' })
  expect(await ipc.call(INVOKE.profilesRemove, { routerId: 1, id: 'default' })).toMatchObject({ code: 'INVALID_INPUT' })
  unlocked = false
  expect(await ipc.call(INVOKE.profilesList, { routerId: 1 })).toEqual({ ok: false, code: 'LOCKED' })
})
