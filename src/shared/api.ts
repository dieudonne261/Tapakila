// Types échangés entre le processus principal et l'interface.
import type { ErrorCode, Result } from './result'

export interface AppInfo {
  version: string
  micaSupported: boolean
}

/** Thème choisi dans Réglages › Apparence ; `system` suit le réglage de Windows. */
export type ThemeMode = 'system' | 'light' | 'dark'
export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark']

export interface UiSettings {
  mica: boolean
  businessName: string
  theme: ThemeMode
}

// Compte gérant (tâche 5)

export interface AuthState {
  hasAccount: boolean
  unlocked: boolean
  managerName: string | null
  retryAfterMs: number
}

export interface SetupInput {
  managerName: string
  password: string
}

export interface LoginInput {
  password: string
}

export interface ChangePasswordInput {
  current: string
  next: string
}

// Routeurs (tâches 8 et 9)

export type ConnState = 'connecting' | 'online' | 'offline'

export interface RouterStatus {
  id: number
  state: ConnState
  lastSeenAt: string | null
  lastError: ErrorCode | null
  nextRetryAt: string | null
  identity: string | null
  version: string | null
}

export interface RouterProbe {
  identity: string
  version: string
  board: string
}

export interface RouterInput {
  name: string
  host: string
  port: number
  useTls: boolean
  username: string
  password: string
  hotspotName: string
  currency: string
}

/** `password` : `null` = inchangé ; `''` = mot de passe vide (valeur d'usine de MikroTik). */
export interface RouterUpdateInput extends Omit<RouterInput, 'password'> {
  id: number
  password: string | null
}

/** `password` : `null` = mot de passe enregistré du routeur `id`. */
export interface RouterTestInput {
  id: number | null
  host: string
  port: number
  useTls: boolean
  username: string
  password: string | null
}

export interface RouterView extends Omit<RouterInput, 'password'> {
  id: number
  createdAt: string
  updatedAt: string
}

// Profils hotspot (lot 2)

/** À l'expiration : supprimer ou bloquer le ticket, avec ou sans enregistrement de la vente sur le routeur. */
export type ExpireMode = 'none' | 'remove' | 'remove-record' | 'block' | 'block-record'
export const EXPIRE_MODES: readonly ExpireMode[] = ['remove-record', 'remove', 'block-record', 'block', 'none']

/** Auteur du script de connexion du profil. */
export type ScriptOrigin = 'tapakila' | 'mikhmon' | 'other' | 'none'

export interface ProfileInput {
  name: string
  /** Écriture RouterOS, montant puis descendant (`1M/2M`) ; vide = sans limite. */
  rateLimit: string
  /** `null` = illimité. */
  sharedUsers: number | null
  expire: ExpireMode
  /** Durée RouterOS (`1d`) ; sans effet quand `expire` vaut `none`. */
  validity: string
  price: number
  lockMac: boolean
}

export interface ProfileView extends Omit<ProfileInput, 'price'> {
  /** Identifiant RouterOS (`*1`). */
  id: string
  /** `null` : le profil ne porte aucun prix. */
  price: number | null
  isDefault: boolean
  script: ScriptOrigin
  /** La tâche qui fait expirer les tickets est active sur le routeur. */
  monitored: boolean
}

export interface ProfileCopyResult {
  routerId: number
  ok: boolean
  code?: ErrorCode
  detail?: string
}

/** API exposée par le preload sous `window.mikro` : une seule entrée objet par appel. */
export interface MikroApi {
  app: {
    info(): Promise<Result<AppInfo>>
    quit(): Promise<Result<void>>
  }
  auth: {
    state(): Promise<Result<AuthState>>
    setup(input: SetupInput): Promise<Result<AuthState>>
    login(input: LoginInput): Promise<Result<AuthState>>
    lock(): Promise<Result<AuthState>>
    changePassword(input: ChangePasswordInput): Promise<Result<void>>
    activity(): void
  }
  settings: {
    get(): Promise<Result<UiSettings>>
    set(patch: Partial<UiSettings>): Promise<Result<UiSettings>>
  }
  routers: {
    list(): Promise<Result<RouterView[]>>
    create(input: RouterInput): Promise<Result<RouterView>>
    update(input: RouterUpdateInput): Promise<Result<RouterView>>
    remove(input: { id: number }): Promise<Result<void>>
    test(input: RouterTestInput): Promise<Result<RouterProbe>>
    statuses(): Promise<Result<RouterStatus[]>>
    reconnect(input: { id: number }): Promise<Result<void>>
  }
  profiles: {
    list(input: { routerId: number }): Promise<Result<ProfileView[]>>
    create(input: { routerId: number; profile: ProfileInput }): Promise<Result<ProfileView>>
    update(input: { routerId: number; id: string; profile: ProfileInput }): Promise<Result<ProfileView>>
    remove(input: { routerId: number; id: string }): Promise<Result<void>>
    copy(input: { routerId: number; id: string; targets: number[] }): Promise<Result<ProfileCopyResult[]>>
  }
  on: {
    routerStatus(cb: (status: RouterStatus) => void): () => void
    authLocked(cb: (state: AuthState) => void): () => void
  }
}
