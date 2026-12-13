import { beforeEach, expect, test, vi } from 'vitest'
import { INVOKE } from '../../shared/channels'
import { nullLogger } from '../logger'
import { SettingsService } from '../settings/settings-service'
import { migratedDb } from '../testing/db'
import { fakeIpcMain, TRUSTED } from '../testing/ipc'
import { registerIpc } from './handlers'
import { createIpcRegistry } from './registry'

let ipc: ReturnType<typeof fakeIpcMain>
let unlocked: boolean
let applyMica: ReturnType<typeof vi.fn<(on: boolean) => void>>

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
    applyMica
  })
}

beforeEach(() => {
  ipc = fakeIpcMain()
  unlocked = true
  applyMica = vi.fn<(on: boolean) => void>()
})

test('settings:set enregistre puis applique Mica', async () => {
  setup(true)
  expect(await ipc.call(INVOKE.settingsSet, { mica: false, businessName: '  Cyber Dede ' })).toEqual({
    ok: true,
    value: { mica: false, businessName: 'Cyber Dede' }
  })
  expect(applyMica).toHaveBeenLastCalledWith(false)
  await ipc.call(INVOKE.settingsSet, { mica: true })
  expect(applyMica).toHaveBeenLastCalledWith(true)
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
  expect(await ipc.call(INVOKE.settingsGet)).toEqual({ ok: true, value: { mica: true, businessName: 'Dede Services' } })
  expect(await ipc.call(INVOKE.settingsSet, { mica: false })).toEqual({ ok: false, code: 'LOCKED' })
  expect(applyMica).not.toHaveBeenCalled()
})
