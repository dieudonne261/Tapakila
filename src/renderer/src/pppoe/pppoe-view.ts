// Logique sans React de l'écran PPPoE.
import type {
  PayInput,
  PppProfile,
  PppProfileInput,
  Subscriber,
  SubscriberCreateInput,
  SubscriberState,
  SubscriberTracking
} from '../../../shared/api'
import { amountRule, numberText, parseAmount } from '../../../shared/currency'
import { addMonths, dayOfMonth, daysUntil, nextDue } from '../../../shared/due'
import { t } from '../../../shared/i18n'
import { isIp } from '../../../shared/network'
import { PppProfileSchema, SubscriberCreateSchema } from '../../../shared/schemas'
import { CODE_CHARS } from '../../../shared/ticket-codes'
import { matchesSearch } from '../active/active-list'
import { joinRate, splitRate, type RateFields } from '../profiles/profile-form'

/** Ordre d'affichage : ce qui demande une action d'abord. */
export const STATES: readonly SubscriberState[] = ['late', 'soon', 'ok', 'untracked', 'suspended', 'absent']

export const byState = (a: Subscriber, b: Subscriber): number =>
  STATES.indexOf(a.state) - STATES.indexOf(b.state) ||
  (a.tracking?.dueOn ?? '').localeCompare(b.tracking?.dueOn ?? '') ||
  a.name.localeCompare(b.name, 'fr', { numeric: true })

export function filterSubscribers(list: readonly Subscriber[], search: string, state: SubscriberState | ''): Subscriber[] {
  return list.filter(
    (s) => (state === '' || s.state === state) && matchesSearch(search, [s.name, s.tracking?.phone ?? '', s.profile ?? '', s.address])
  )
}

export const dateText = (day: string): string => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`

/** Sous la date : « Retard de 4 jours », « Demain ». Vide si l'échéance ne presse pas ou ne compte plus. */
export function dueText(sub: Subscriber, today: string): string {
  if (!sub.tracking || !['late', 'soon', 'ok'].includes(sub.state)) return ''
  const days = daysUntil(sub.tracking.dueOn, today)
  if (days === -1) return t('pppoe.lateOne')
  if (days < 0) return t('pppoe.lateDays', { n: -days })
  return days === 0 ? t('pppoe.today') : days === 1 ? t('pppoe.tomorrow') : t('pppoe.inDays', { n: days })
}

/** Montant proposé dans un champ : espaces simples, comme au clavier. */
const typed = (amount: number): string => numberText(amount).replace(/\s/g, ' ')

const MONTHS = /^(?:[1-9]|1[0-2])$/

/** `amount: null` : montant pas encore modifié, celui des mois choisis est proposé. */
export function checkPay(
  sub: Subscriber,
  form: { months: string; amount: string | null },
  today: string,
  currency: string
): {
  amount: string
  dueOn: string | null
  /** Le mois part d'aujourd'hui, pas de l'ancienne échéance. */
  restart: boolean
  errors: { months?: string; amount?: string }
  input: PayInput | null
} {
  const { tracking } = sub
  const months = MONTHS.test(form.months.trim()) ? Number(form.months) : null
  const suspended = sub.state === 'suspended'
  const dueOn = tracking && months !== null ? nextDue({ ...tracking, suspended }, months, today).dueOn : null
  const proposed = tracking && months !== null ? typed(Math.round(tracking.monthly * months * 100) / 100) : ''
  const text = form.amount ?? proposed
  const amount = parseAmount(text, currency)
  return {
    amount: text,
    dueOn,
    restart: suspended && tracking !== null && tracking.dueOn < today,
    errors: {
      ...(months === null ? { months: t('pppoe.pay.monthsRule') } : {}),
      ...(amount === null && months !== null ? { amount: amountRule(currency) } : {})
    },
    input: tracking && months !== null && dueOn !== null && amount !== null ? { subscriberId: tracking.id, months, amount, dueOn } : null
  }
}

export interface SubscriberForm {
  name: string
  password: string
  profile: string
  address: string
  tracked: boolean
  phone: string
  monthly: string
  dueOn: string
}

export function subscriberForm(sub: Subscriber | null, today: string): SubscriberForm {
  const tracking = sub?.tracking
  return {
    name: sub?.name ?? '',
    password: '',
    profile: sub?.profile ?? '',
    address: sub?.address ?? '',
    tracked: sub === null || tracking !== null,
    phone: tracking?.phone ?? '',
    monthly: tracking ? typed(tracking.monthly) : '',
    dueOn: tracking?.dueOn ?? addMonths(today, 1, dayOfMonth(today))
  }
}

export type SubscriberField = Exclude<keyof SubscriberForm, 'tracked'>
type SubscriberValues = Omit<SubscriberCreateInput, 'routerId' | 'password'> & { password: string | null }

const RULES: Record<SubscriberField, (currency: string) => string> = {
  name: () => t('pppoe.dialog.nameRule'),
  password: () => t('pppoe.dialog.passwordRule'),
  profile: () => t('pppoe.dialog.profileRule'),
  address: () => t('pppoe.dialog.addressRule'),
  phone: () => t('pppoe.dialog.phoneRule'),
  monthly: amountRule,
  dueOn: () => t('pppoe.dialog.dueRule')
}

/** En modification, le nom ne change pas et un mot de passe vide reste inchangé. */
export function checkSubscriber(
  form: SubscriberForm,
  mode: 'new' | 'edit',
  currency: string
): { errors: Partial<Record<SubscriberField, string>>; values: SubscriberValues | null } {
  const tracking: SubscriberTracking | null = form.tracked
    ? { phone: form.phone, monthly: parseAmount(form.monthly, currency) ?? Number.NaN, dueOn: form.dueOn }
    : null
  const keepPassword = mode === 'edit' && form.password === ''
  const parsed = SubscriberCreateSchema.safeParse({
    // Valeurs acceptées à la place de celles qui ne sont pas vérifiées en modification.
    routerId: 1,
    name: mode === 'edit' ? 'x' : form.name,
    password: keepPassword ? 'inchange' : form.password,
    profile: form.profile,
    address: form.address,
    tracking
  })
  if (parsed.success) {
    const { profile, address, tracking: checked, name, password } = parsed.data
    return {
      errors: {},
      values: { name: mode === 'edit' ? form.name : name, password: keepPassword ? null : password, profile, address, tracking: checked }
    }
  }
  const errors: Partial<Record<SubscriberField, string>> = {}
  for (const { path } of parsed.error.issues) {
    const field = String(path.at(-1))
    if (field in RULES) errors[field as SubscriberField] = RULES[field as SubscriberField](currency)
  }
  return { errors, values: null }
}

const PASSWORD_LENGTH = 10

export function randomPassword(): string {
  const chars = CODE_CHARS.mixed
  // Octets au-delà du dernier multiple écartés : chaque caractère a la même chance.
  const limit = 256 - (256 % chars.length)
  let password = ''
  while (password.length < PASSWORD_LENGTH) {
    const [byte = 255] = crypto.getRandomValues(new Uint8Array(1))
    if (byte < limit) password += chars[byte % chars.length]
  }
  return password
}

export interface PppProfileForm extends RateFields {
  name: string
  local: string
  remote: string
}
export type PppProfileField = 'name' | 'rateLimit' | 'local'

export function pppProfileForm(profile: PppProfile | null): PppProfileForm {
  return {
    name: profile?.name ?? '',
    ...splitRate(profile?.rateLimit ?? ''),
    local: profile?.localAddress ?? '',
    remote: profile?.remoteAddress ?? ''
  }
}

export function checkPppProfile(
  form: PppProfileForm,
  pools: readonly string[]
): { errors: Partial<Record<PppProfileField, string>>; input: PppProfileInput | null } {
  const parsed = PppProfileSchema.safeParse({
    name: form.name, rateLimit: joinRate(form), localAddress: form.local, remoteAddress: form.remote
  })
  const errors: Partial<Record<PppProfileField, string>> = {}
  for (const { path } of parsed.success ? [] : parsed.error.issues) {
    if (path[0] === 'name') errors.name = t('profiles.rules.name')
    if (path[0] === 'rateLimit') errors.rateLimit = t('profiles.rules.rateLimit')
  }
  const local = form.local.trim()
  if (local !== '' && !isIp(local) && !pools.includes(local)) errors.local = t('pppoe.profile.localRule')
  return { errors, input: parsed.success && errors.local === undefined ? parsed.data : null }
}
