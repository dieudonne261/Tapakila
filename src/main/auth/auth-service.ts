import { EventEmitter } from 'node:events'
import type { AuthState, ChangePasswordInput, LoginInput, SetupInput } from '../../shared/api'
import type { AuditService } from '../audit/audit-service'
import type { DB } from '../db/database'
import { AppError } from '../errors'
import { hashPassword, verifyPassword } from './password'

export interface AuthOptions {
  /** Verrouillage après cette durée sans activité du gérant (10 min). */
  idleMs?: number
  /** Échecs consécutifs avant blocage (5). */
  maxAttempts?: number
  /** Durée du blocage (60 s). */
  blockMs?: number
}

interface ManagerRow {
  id: number
  name: string
  password_hash: string
}

/** Compte gérant : création, connexion, verrouillage automatique. Émet `'locked'` avec l'`AuthState`. */
export class AuthService extends EventEmitter<{ locked: [AuthState] }> {
  private readonly idleMs: number
  private readonly maxAttempts: number
  private readonly blockMs: number
  private unlocked = false
  private idleTimer: ReturnType<typeof setTimeout> | null = null
  private failures = 0
  private blockedUntil = 0
  private loginQueue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly db: DB,
    private readonly audit: AuditService,
    opts: AuthOptions = {}
  ) {
    super()
    this.idleMs = opts.idleMs ?? 600_000
    this.maxAttempts = opts.maxAttempts ?? 5
    this.blockMs = opts.blockMs ?? 60_000
  }

  private manager(): ManagerRow | undefined {
    return this.db
      .prepare("select id, name, password_hash from users where role = 'gerant' order by id limit 1")
      .get() as ManagerRow | undefined
  }

  state(): AuthState {
    const manager = this.manager()
    return {
      hasAccount: manager !== undefined,
      unlocked: this.unlocked,
      managerName: manager?.name ?? null,
      retryAfterMs: Math.max(0, this.blockedUntil - Date.now())
    }
  }

  isUnlocked(): boolean {
    return this.unlocked
  }

  async setup(input: SetupInput): Promise<AuthState> {
    if (this.manager()) throw new AppError('ACCOUNT_EXISTS')
    const hash = await hashPassword(input.password)
    this.db.transaction(() => {
      // Nouvelle vérification après le hachage (asynchrone) : un seul compte gérant.
      if (this.manager()) throw new AppError('ACCOUNT_EXISTS')
      this.db.prepare("insert into users(name, password_hash, role) values (?, ?, 'gerant')").run(input.managerName, hash)
      this.audit.record('auth.setup', input.managerName)
    })()
    this.unlock()
    return this.state()
  }

  async login(input: LoginInput): Promise<AuthState> {
    await this.confirm(input)
    this.unlock()
    return this.state()
  }

  /**
   * Vérifie le mot de passe, sans ouvrir la session. Un essai à la fois : chaque échec est compté avant que l'essai
   * suivant soit vérifié (pas de contournement en parallèle).
   */
  confirm(input: LoginInput): Promise<void> {
    const attempt = this.loginQueue.then(() => this.check(input))
    this.loginQueue = attempt.catch(() => undefined)
    return attempt
  }

  private async check(input: LoginInput): Promise<void> {
    const manager = this.manager()
    if (!manager) throw new AppError('NO_ACCOUNT')
    this.throwIfBlocked()
    if (!(await verifyPassword(input.password, manager.password_hash))) {
      this.failures += 1
      if (this.failures >= this.maxAttempts) {
        this.failures = 0
        this.blockedUntil = Date.now() + this.blockMs
        this.audit.record('auth.lockout', `${this.maxAttempts} échecs de connexion`)
      }
      throw new AppError('BAD_PASSWORD')
    }
    this.failures = 0
  }

  lock(): AuthState {
    this.clearIdleTimer()
    if (this.unlocked) {
      this.unlocked = false
      const state = this.state()
      this.emit('locked', state)
      return state
    }
    return this.state()
  }

  /** Activité du gérant : relance le délai de verrouillage (sans effet si la session est verrouillée). */
  touch(): void {
    if (this.unlocked) this.armIdleTimer()
  }

  async changePassword(input: ChangePasswordInput): Promise<void> {
    const manager = this.manager()
    if (!manager) throw new AppError('NO_ACCOUNT')
    if (!(await verifyPassword(input.current, manager.password_hash))) throw new AppError('BAD_PASSWORD')
    const hash = await hashPassword(input.next)
    this.db.prepare('update users set password_hash = ? where id = ?').run(hash, manager.id)
    this.audit.record('auth.password-changed', manager.name)
  }

  private throwIfBlocked(): void {
    const remaining = this.blockedUntil - Date.now()
    if (remaining > 0) throw new AppError('TOO_MANY_ATTEMPTS', String(Math.ceil(remaining / 1000)))
  }

  private unlock(): void {
    this.unlocked = true
    this.armIdleTimer()
  }

  private armIdleTimer(): void {
    this.clearIdleTimer()
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null
      this.lock()
    }, this.idleMs)
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.idleTimer = null
  }
}
