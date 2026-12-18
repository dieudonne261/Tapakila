// Types échangés entre le processus principal et l'interface.
import type { ErrorCode, Result } from './result'

export interface AppInfo {
  version: string
  micaSupported: boolean
}

/** Thème choisi dans Réglages › Apparence ; `system` suit le réglage de Windows. */
export type ThemeMode = 'system' | 'light' | 'dark'
export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark']

/** Boutons de la fenêtre dessinés par l'interface en plein écran (Windows masque alors les siens). */
export type WindowAction = 'minimize' | 'exitFullScreen' | 'close'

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

/** API exposée par le preload sous `window.mikro` : une seule entrée objet par appel. */
export interface MikroApi {
  app: {
    info(): Promise<Result<AppInfo>>
    quit(): Promise<Result<void>>
    window(action: WindowAction): Promise<Result<void>>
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
  on: {
    routerStatus(cb: (status: RouterStatus) => void): () => void
    authLocked(cb: (state: AuthState) => void): () => void
  }
}
