import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { recordingLogger } from '../testing/ipc'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { version } from '../../../package.json'
import { noteLines, UpdateService, type Updater } from './update-service'

class FakeUpdater extends EventEmitter {
  autoDownload = false
  autoInstallOnAppQuit = true
  allowPrerelease = true
  allowDowngrade = true
  checkForUpdates = vi.fn(async (): Promise<unknown> => null)
  quitAndInstall = vi.fn()
}

let updater: FakeUpdater
let svc: UpdateService
let logger: ReturnType<typeof recordingLogger>
const states: string[] = []

beforeEach(() => {
  vi.useFakeTimers()
  updater = new FakeUpdater()
  logger = recordingLogger()
  states.length = 0
  svc = new UpdateService({ updater: updater as unknown as Updater, logger })
  svc.on('changed', (s) => states.push(s.status))
})
afterEach(() => {
  svc.stop()
  vi.useRealTimers()
})

test('téléchargement seul, jamais d’installation à la fermeture ni de version plus ancienne', () => {
  expect(updater).toMatchObject({ autoDownload: true, autoInstallOnAppQuit: false, allowPrerelease: false, allowDowngrade: false })
})

test('recherche peu après le démarrage, puis toutes les six heures', async () => {
  svc.start()
  expect(updater.checkForUpdates).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(30_000)
  expect(updater.checkForUpdates).toHaveBeenCalledTimes(1)
  updater.emit('update-not-available', {})
  await vi.advanceTimersByTimeAsync(6 * 3_600_000)
  expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
})

test('du téléchargement à l’installation', async () => {
  await svc.check()
  const info = { version: '0.2.0', releaseNotes: 'Version 0.2.0\nUne nouveauté' }
  updater.emit('update-available', info)
  updater.emit('download-progress', { percent: 41.7 })
  expect(svc.state()).toEqual({ status: 'downloading', version: '0.2.0', percent: 41, notes: ['Une nouveauté'] })
  expect(() => svc.install()).toThrow(expect.objectContaining({ code: 'NOT_FOUND' }))
  updater.emit('update-downloaded', info)
  expect(svc.state()).toEqual({ status: 'ready', version: '0.2.0', percent: 100, notes: ['Une nouveauté'] })
  // Prête : une nouvelle recherche n'efface pas le bouton.
  await svc.check()
  expect(updater.checkForUpdates).toHaveBeenCalledTimes(1)
  svc.install()
  expect(updater.quitAndInstall).toHaveBeenCalledWith(true, true)
})

test('même avancement : un seul événement par point de pourcentage', () => {
  updater.emit('update-available', { version: '0.2.0' })
  states.length = 0
  for (const percent of [10.1, 10.2, 10.9, 11]) updater.emit('download-progress', { percent })
  expect(states).toHaveLength(2)
})

test('sans Internet : erreur discrète, notée dans le journal, nouvel essai possible', async () => {
  updater.checkForUpdates.mockRejectedValueOnce(new Error('net::ERR_INTERNET_DISCONNECTED'))
  await svc.check()
  expect(svc.state().status).toBe('error')
  expect(logger.calls[0]![0]).toBe('warn')
  await svc.check()
  expect(updater.checkForUpdates).toHaveBeenCalledTimes(2)
})

test('version de développement : aucune recherche', async () => {
  const dev = new UpdateService({ updater: null, logger })
  dev.start()
  await dev.check()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(dev.state().status).toBe('disabled')
})

test('nouveautés : les phrases du fichier, jamais les notes en HTML de GitHub', () => {
  expect(noteLines('Version 9.9.9\nPremière phrase\n\n  Deuxième phrase \n')).toEqual(['Première phrase', 'Deuxième phrase'])
  expect(noteLines('<p>Full Changelog</p>')).toEqual([])
  expect(noteLines(undefined)).toEqual([])
  expect(noteLines([{ version: '1', note: 'x' }])).toEqual([])
})

test('nouveautes.txt est écrit pour cette version, en peu de mots', () => {
  const text = readFileSync(join(import.meta.dirname, '../../../nouveautes.txt'), 'utf8')
  expect(text.split('\n')[0]).toBe(`Version ${version}`)
  expect(noteLines(text).length).toBeGreaterThan(0)
  expect(text.split('\n').slice(1).filter(Boolean)).toHaveLength(noteLines(text).length)
})
