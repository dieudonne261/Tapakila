import { EventEmitter } from 'node:events'
import type { UpdateState } from '../../shared/api'
import { AppError } from '../errors'
import type { Logger } from '../logger'

/** Laisse les routeurs se connecter et les ventes se lire d'abord. */
const FIRST_CHECK_MS = 30_000
const CHECK_EVERY_MS = 6 * 60 * 60_000

/** Partie d'electron-updater utilisée ici. */
export interface Updater {
  autoDownload: boolean
  autoInstallOnAppQuit: boolean
  allowPrerelease: boolean
  allowDowngrade: boolean
  checkForUpdates(): Promise<unknown>
  quitAndInstall(isSilent: boolean, isForceRunAfter: boolean): void
  on(event: 'update-available' | 'update-downloaded', cb: (info: { version: string }) => void): unknown
  on(event: 'update-not-available', cb: () => void): unknown
  on(event: 'download-progress', cb: (progress: { percent: number }) => void): unknown
  on(event: 'error', cb: (err: Error) => void): unknown
}

/** Nouvelles versions publiées sur GitHub : téléchargées seules, installées quand le gérant le demande. */
export class UpdateService extends EventEmitter<{ changed: [UpdateState] }> {
  private current: UpdateState
  private timers: ReturnType<typeof setTimeout>[] = []

  /** `updater: null` : version de développement, sans mise à jour. */
  constructor(private readonly deps: { updater: Updater | null; logger: Logger }) {
    super()
    const { updater } = deps
    this.current = { status: updater ? 'idle' : 'disabled', version: null, percent: 0 }
    if (!updater) return
    updater.autoDownload = true
    // Jamais à la fermeture : un PC éteint aussitôt après laisserait Tapakila à moitié installé.
    updater.autoInstallOnAppQuit = false
    updater.allowPrerelease = false
    updater.allowDowngrade = false
    updater.on('update-available', ({ version }) => this.set({ status: 'downloading', version, percent: 0 }))
    updater.on('update-not-available', () => this.set({ status: 'current', version: null, percent: 0 }))
    updater.on('download-progress', ({ percent }) => {
      const whole = Math.floor(percent)
      if (whole !== this.current.percent) this.set({ ...this.current, status: 'downloading', percent: whole })
    })
    updater.on('update-downloaded', ({ version }) => this.set({ status: 'ready', version, percent: 100 }))
    updater.on('error', (err) => this.fail(err))
  }

  state(): UpdateState {
    return this.current
  }

  start(): void {
    if (!this.deps.updater) return
    this.timers = [
      setTimeout(() => void this.check(), FIRST_CHECK_MS),
      setInterval(() => void this.check(), CHECK_EVERY_MS)
    ]
  }

  stop(): void {
    for (const timer of this.timers) clearTimeout(timer)
  }

  async check(): Promise<void> {
    const { updater } = this.deps
    if (!updater || ['checking', 'downloading', 'ready'].includes(this.current.status)) return
    this.set({ status: 'checking', version: null, percent: 0 })
    try {
      await updater.checkForUpdates()
    } catch (err) {
      this.fail(err)
    }
  }

  /** Ferme Tapakila, installe et le rouvre. */
  install(): void {
    if (!this.deps.updater || this.current.status !== 'ready') throw new AppError('NOT_FOUND')
    this.deps.updater.quitAndInstall(true, true)
  }

  private fail(err: unknown): void {
    // electron-updater annonce la même erreur par événement et par promesse.
    if (this.current.status === 'error') return
    this.deps.logger.warn('Mise à jour', { erreur: err instanceof Error ? err.message.split('\n')[0] : String(err) })
    this.set({ status: 'error', version: null, percent: 0 })
  }

  private set(state: UpdateState): void {
    this.current = state
    this.emit('changed', state)
  }
}
