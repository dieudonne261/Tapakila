// Logique sans React des écrans Routeurs : formulaire, choix du routeur, « dernière réponse ».
import type { RouterInput, RouterTestInput, RouterUpdateInput, RouterView } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { RouterInputSchema, RouterTestSchema, RouterUpdateSchema } from '../../../shared/schemas'

export interface RouterFormValues {
  name: string
  host: string
  /** Texte saisi : converti en nombre à la validation. */
  port: string
  /** Le gérant a saisi le port lui-même : SSL ne le change plus. */
  portEdited: boolean
  useTls: boolean
  username: string
  password: string
  /** En modification : décoché, le mot de passe enregistré est gardé. */
  changePassword: boolean
  hotspotName: string
  currency: string
}

export type RouterField = 'name' | 'host' | 'port' | 'username' | 'password' | 'hotspotName' | 'currency'

const PORT_API = '8728'
const PORT_API_SSL = '8729'

/** `currency` : celle du commerce. */
export function emptyForm(currency: string): RouterFormValues {
  return {
    name: '',
    host: '',
    port: PORT_API,
    portEdited: false,
    useTls: false,
    username: 'admin',
    password: '',
    changePassword: true,
    hotspotName: '',
    currency
  }
}

export function formFromView(view: RouterView): RouterFormValues {
  return {
    name: view.name,
    host: view.host,
    port: String(view.port),
    portEdited: true,
    useTls: view.useTls,
    username: view.username,
    password: '',
    changePassword: false,
    hotspotName: view.hotspotName,
    currency: view.currency
  }
}

export function withTls(values: RouterFormValues, useTls: boolean): RouterFormValues {
  if (values.portEdited) return { ...values, useTls }
  return { ...values, useTls, port: useTls ? PORT_API_SSL : PORT_API }
}

/** Port saisi → nombre (NaN si ce n'est pas un entier écrit en chiffres). */
function portNumber(text: string): number {
  return /^\d{1,5}$/.test(text.trim()) ? Number(text.trim()) : Number.NaN
}

const RULES: Record<RouterField, () => string> = {
  name: () => t('routers.rules.name'),
  host: () => t('routers.rules.host'),
  port: () => t('routers.rules.port'),
  username: () => t('routers.rules.username'),
  password: () => t('routers.rules.password'),
  hotspotName: () => t('routers.rules.hotspotName'),
  currency: () => t('routers.rules.currency')
}

export interface FormCheck<T> {
  errors: Partial<Record<RouterField, string>>
  input: T | null
}

/** Valide le formulaire avec les schémas partagés ; `id` nul = ajout, sinon modification. */
export function validateForm(values: RouterFormValues, id: null): FormCheck<RouterInput>
export function validateForm(values: RouterFormValues, id: number): FormCheck<RouterUpdateInput>
export function validateForm(values: RouterFormValues, id: number | null): FormCheck<RouterInput | RouterUpdateInput>
export function validateForm(values: RouterFormValues, id: number | null): FormCheck<RouterInput | RouterUpdateInput> {
  const fields = {
    name: values.name,
    host: values.host,
    port: portNumber(values.port),
    useTls: values.useTls,
    username: values.username,
    password: values.password,
    hotspotName: values.hotspotName,
    currency: values.currency
  }
  const parsed =
    id === null
      ? RouterInputSchema.safeParse(fields)
      : RouterUpdateSchema.safeParse({ ...fields, id, password: values.changePassword ? values.password : null })
  if (parsed.success) return { errors: {}, input: parsed.data }
  const errors: Partial<Record<RouterField, string>> = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && field in RULES) errors[field as RouterField] = RULES[field as RouterField]()
  }
  return { errors, input: null }
}

/** Paramètres du test de connexion ; `null` si l'adresse, le port ou l'utilisateur sont invalides. */
export function testInput(values: RouterFormValues, id: number | null): RouterTestInput | null {
  const parsed = RouterTestSchema.safeParse({
    id,
    host: values.host,
    port: portNumber(values.port),
    useTls: values.useTls,
    username: values.username,
    password: id !== null && !values.changePassword ? null : values.password
  })
  return parsed.success ? parsed.data : null
}

/** Routeur à afficher : celui gardé s'il existe encore, sinon le premier. */
export function pickRouter(routers: readonly RouterView[], savedId: number | null): number | null {
  if (savedId !== null && routers.some((r) => r.id === savedId)) return savedId
  return routers[0]?.id ?? null
}

export function lastSeenText(lastSeenAt: string | null, now: number): string {
  if (lastSeenAt === null) return t('routers.never')
  const seconds = Math.max(0, Math.round((now - Date.parse(lastSeenAt)) / 1000))
  if (seconds < 60) return t('routers.secondsAgo', { n: seconds })
  if (seconds < 3600) return t('routers.minutesAgo', { n: Math.floor(seconds / 60) })
  return t('routers.hoursAgo', { n: Math.floor(seconds / 3600) })
}
