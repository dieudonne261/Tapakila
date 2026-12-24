// Logique sans React de l'écran Profils : formulaire, textes des colonnes.
import type { ExpireMode, ProfileInput, ProfileView } from '../../../shared/api'
import { splitValidity, type ValidityUnit } from '../../../shared/format'
import { t } from '../../../shared/i18n'
import { ProfileInputSchema } from '../../../shared/schemas'

export interface ProfileFormValues {
  name: string
  up: string
  down: string
  /** Débit avec rafales, écrit ailleurs : montré et gardé tel quel. */
  advancedRate: string | null
  sharedUsers: string
  expire: ExpireMode
  validity: string
  unit: ValidityUnit
  price: string
  lockMac: boolean
}

export type ProfileField = 'name' | 'rateLimit' | 'sharedUsers' | 'validity' | 'price'

export function emptyProfileForm(): ProfileFormValues {
  return {
    name: '',
    up: '',
    down: '',
    advancedRate: null,
    sharedUsers: '1',
    expire: 'remove-record',
    validity: '1',
    unit: 'd',
    price: '',
    lockMac: false
  }
}

export type RateFields = Pick<ProfileFormValues, 'up' | 'down' | 'advancedRate'>

export function splitRate(rateLimit: string): RateFields {
  const simple = /^(\d+[kKMG]?)\/(\d+[kKMG]?)$/.exec(rateLimit)
  return {
    up: simple?.[1] ?? '',
    down: simple?.[2] ?? '',
    advancedRate: simple || rateLimit === '' ? null : rateLimit
  }
}

export function profileFormFromView(view: ProfileView): ProfileFormValues {
  return {
    name: view.name,
    ...splitRate(view.rateLimit),
    sharedUsers: view.sharedUsers === null ? '' : String(view.sharedUsers),
    expire: view.expire,
    ...splitValidity(view.validity),
    price: view.price === null ? '' : String(view.price),
    lockMac: view.lockMac
  }
}

/** « 512k », « 2m », « 1 M » : écriture attendue par RouterOS, où k, M et G sont les seules lettres. */
function rate(text: string): string {
  return text.replace(/\s/g, '').replace(/m$/, 'M').replace(/K$/, 'k').replace(/g$/, 'G')
}

export function joinRate(values: RateFields): string {
  if (values.advancedRate !== null) return values.advancedRate
  const up = rate(values.up)
  const down = rate(values.down)
  // Un seul sens rempli donne « 1M/ », refusé par la règle : les deux sont demandés.
  return up === '' && down === '' ? '' : `${up}/${down}`
}

function decimal(text: string): number {
  const clean = text.replace(/\s/g, '').replace(',', '.')
  return /^\d+(\.\d{1,2})?$/.test(clean) ? Number(clean) : Number.NaN
}

const RULES: Record<ProfileField, () => string> = {
  name: () => t('profiles.rules.name'),
  rateLimit: () => t('profiles.rules.rateLimit'),
  sharedUsers: () => t('profiles.rules.sharedUsers'),
  validity: () => t('profiles.rules.validity'),
  price: () => t('profiles.rules.price')
}

export function validateProfile(values: ProfileFormValues): {
  errors: Partial<Record<ProfileField, string>>
  input: ProfileInput | null
} {
  const shared = values.sharedUsers.trim()
  const amount = values.validity.trim()
  const parsed = ProfileInputSchema.safeParse({
    name: values.name,
    rateLimit: joinRate(values),
    sharedUsers: shared === '' ? null : /^\d+$/.test(shared) ? Number(shared) : Number.NaN,
    expire: values.expire,
    validity: values.expire === 'none' ? '' : /^\d+$/.test(amount) ? `${Number(amount)}${values.unit}` : amount || '?',
    price: decimal(values.price),
    lockMac: values.lockMac
  })
  if (parsed.success) return { errors: {}, input: parsed.data }
  const errors: Partial<Record<ProfileField, string>> = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && field in RULES) errors[field as ProfileField] = RULES[field as ProfileField]()
  }
  return { errors, input: null }
}
