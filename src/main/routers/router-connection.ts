import { EventEmitter } from 'node:events'
import type { ConnState, RouterProbe, RouterStatus } from '../../shared/api'
import type { ErrorCode } from '../../shared/result'
import { AppError } from '../errors'
import type { Params, Row, RouterOsSession, RunOptions } from '../routeros/client'

export interface ConnectionTarget {
  id: number
  host: string
  port: number
  useTls: boolean
  username: string
  password: string
}

export type OpenSession = (target: ConnectionTarget) => Promise<RouterOsSession>

export interface ConnectionOptions {
  /** Délais entre deux tentatives (5 s, 15 s, puis 60 s). */
  backoffMs?: number[]
  /** Intervalle du contrôle de santé (30 s). */
  healthMs?: number
  /** Délai de réponse de chaque commande (5 s). */
  timeoutMs?: number
}

/** Identité, version et carte du routeur. */
export async function probe(session: RouterOsSession): Promise<RouterProbe> {
  const [identity] = await session.run('/system/identity/print')
  const [resource] = await session.run('/system/resource/print')
  return {
    identity: identity?.['name'] ?? '',
    version: resource?.['version'] ?? '',
    board: resource?.['board-name'] ?? ''
  }
}

function codeOf(err: unknown, fallback: ErrorCode): ErrorCode {
  return err instanceof AppError ? err.code : fallback
}

const iso = (ms: number): string => new Date(ms).toISOString()

/**
 * Connexion suivie à un routeur : une session réutilisée, une file (une commande à la fois),
 * reconnexion automatique avec délai croissant et contrôle de santé. Émet `'status'`.
 */
export class RouterConnection extends EventEmitter<{ status: [RouterStatus] }> {
  private readonly backoffMs: number[]
  private readonly healthMs: number
  private readonly timeoutMs: number

  private state: ConnState = 'offline'
  private lastSeenAt: string | null = null
  private lastError: ErrorCode | null = null
  private nextRetryAt: string | null = null
  private identity: string | null = null
  private version: string | null = null

  private session: RouterOsSession | null = null
  private running = false
  /** Change à chaque tentative, arrêt ou reconnexion : une tentative périmée ne touche plus à rien. */
  private attempt = 0
  private failures = 0
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private healthTimer: ReturnType<typeof setInterval> | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private queued = 0

  constructor(
    private readonly target: ConnectionTarget,
    private readonly open: OpenSession,
    opts: ConnectionOptions = {}
  ) {
    super()
    this.backoffMs = opts.backoffMs ?? [5000, 15000, 60000]
    this.healthMs = opts.healthMs ?? 30000
    this.timeoutMs = opts.timeoutMs ?? 5000
  }

  status(): RouterStatus {
    return {
      id: this.target.id,
      state: this.state,
      lastSeenAt: this.lastSeenAt,
      lastError: this.lastError,
      nextRetryAt: this.nextRetryAt,
      identity: this.identity,
      version: this.version
    }
  }

  start(): void {
    if (this.running) return
    this.running = true
    void this.connect()
  }

  async stop(): Promise<void> {
    this.running = false
    this.attempt += 1
    this.clearTimers()
    const session = this.session
    this.session = null
    session?.close()
    this.nextRetryAt = null
    this.setState('offline')
  }

  /** Nouvelle tentative immédiate, compteur remis à zéro (sans effet si en ligne ou en cours de connexion). */
  reconnectNow(): void {
    if (!this.running || this.state !== 'offline') return
    this.failures = 0
    void this.connect()
  }

  run(command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> {
    if (this.state !== 'online' || !this.session) return Promise.reject(new AppError('ROUTER_OFFLINE'))
    this.queued += 1
    const task = this.queue.then(() => this.execute(command, params, opts))
    const settled = task.finally(() => {
      this.queued -= 1
    })
    this.queue = settled.catch(() => undefined)
    return settled
  }

  private async execute(command: string, params: Params, opts: RunOptions): Promise<Row[]> {
    const session = this.session
    if (!session || session.closed) throw new AppError('ROUTER_OFFLINE')
    try {
      const rows = await session.run(command, params, { ...opts, timeoutMs: opts.timeoutMs ?? this.timeoutMs })
      this.lastSeenAt = iso(Date.now())
      return rows
    } catch (err) {
      const code = codeOf(err, 'INTERNAL')
      // Délai dépassé ou coupure : la session n'est plus fiable. Un !trap laisse la session ouverte.
      if (code === 'ROUTER_TIMEOUT' || code === 'ROUTER_OFFLINE') this.loseSession(session, code)
      throw err
    }
  }

  private async connect(): Promise<void> {
    const attempt = ++this.attempt
    this.clearRetry()
    this.nextRetryAt = null
    this.setState('connecting')

    let session: RouterOsSession
    try {
      session = await this.open(this.target)
    } catch (err) {
      if (attempt === this.attempt) this.fail(codeOf(err, 'ROUTER_UNREACHABLE'))
      return
    }
    if (attempt !== this.attempt) {
      session.close()
      return
    }

    let info: RouterProbe
    try {
      info = await probe(session)
    } catch (err) {
      session.close()
      if (attempt === this.attempt) this.fail(codeOf(err, 'ROUTER_UNREACHABLE'))
      return
    }
    if (attempt !== this.attempt) {
      session.close()
      return
    }

    this.session = session
    session.on('close', (err?: AppError) => this.loseSession(session, err?.code ?? 'ROUTER_OFFLINE'))
    this.failures = 0
    this.identity = info.identity
    this.version = info.version
    this.lastSeenAt = iso(Date.now())
    this.lastError = null
    this.setState('online')
    this.healthTimer = setInterval(() => this.healthCheck(), this.healthMs)
  }

  private healthCheck(): void {
    if (this.queued > 0 || this.state !== 'online') return
    this.run('/system/identity/print').then(
      () => this.emit('status', this.status()),
      () => undefined
    )
  }

  /** Session perdue (coupure, délai dépassé) : hors ligne puis nouvelle tentative. */
  private loseSession(session: RouterOsSession, code: ErrorCode): void {
    if (this.session !== session) return
    this.session = null
    this.clearHealth()
    session.close()
    this.attempt += 1
    this.fail(code)
  }

  private fail(code: ErrorCode): void {
    this.failures += 1
    this.lastError = code
    this.clearHealth()
    // Identifiants refusés : réessayer ne corrige rien et remplit le journal du routeur (voire déclenche
    // son blocage anti-intrusion). On attend « Reconnecter » ou l'enregistrement d'un nouveau mot de passe.
    if (this.running && code !== 'ROUTER_AUTH_FAILED') {
      const delay = this.backoffMs[Math.min(this.failures - 1, this.backoffMs.length - 1)] ?? 60000
      this.nextRetryAt = iso(Date.now() + delay)
      this.retryTimer = setTimeout(() => {
        this.retryTimer = null
        void this.connect()
      }, delay)
    }
    this.setState('offline')
  }

  private setState(state: ConnState): void {
    this.state = state
    this.emit('status', this.status())
  }

  private clearRetry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null
  }

  private clearHealth(): void {
    if (this.healthTimer) clearInterval(this.healthTimer)
    this.healthTimer = null
  }

  private clearTimers(): void {
    this.clearRetry()
    this.clearHealth()
  }
}
