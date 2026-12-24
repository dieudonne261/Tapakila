// Logique sans React de l'écran Tickets : formulaire, état d'un lot.
import type { BatchView, TicketBatchInput, TicketMode } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { TicketBatchSchema } from '../../../shared/schemas'
import { minLength, type CodeKind } from '../../../shared/ticket-codes'

export interface TicketFormValues {
  profile: string
  quantity: string
  mode: TicketMode
  kind: CodeKind
  length: string
  prefix: string
  note: string
  time: string
  timeUnit: 'm' | 'h' | 'd'
  data: string
  dataUnit: 'mb' | 'gb'
}

export type TicketField = 'profile' | 'quantity' | 'length' | 'prefix' | 'note' | 'timeLimit' | 'dataLimit'

const DATA_BYTES = { mb: 1024 ** 2, gb: 1024 ** 3 }

export const emptyTicketForm = (): TicketFormValues => ({
  profile: '',
  quantity: '50',
  mode: 'code',
  kind: 'mixed',
  length: '6',
  prefix: '',
  note: '',
  time: '',
  timeUnit: 'h',
  data: '',
  dataUnit: 'mb'
})

const whole = (text: string): number => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN)

function dataLimit(values: TicketFormValues): number | null {
  const text = values.data.trim().replace(',', '.')
  if (text === '') return null
  return /^\d+(\.\d+)?$/.test(text) ? Math.round(Number(text) * DATA_BYTES[values.dataUnit]) : Number.NaN
}

export function validateTickets(
  values: TicketFormValues,
  routerId: number
): { errors: Partial<Record<TicketField, string>>; input: TicketBatchInput | null } {
  const time = values.time.trim()
  const parsed = TicketBatchSchema.safeParse({
    routerId,
    profile: values.profile,
    quantity: whole(values.quantity),
    mode: values.mode,
    kind: values.kind,
    length: whole(values.length),
    prefix: values.prefix,
    note: values.note,
    timeLimit: time === '' ? '' : `${Number.isNaN(whole(time)) ? '?' : whole(time)}${values.timeUnit}`,
    dataLimit: dataLimit(values)
  })
  if (parsed.success) return { errors: {}, input: parsed.data }
  const quantity = whole(values.quantity)
  const rules: Record<TicketField, () => string> = {
    profile: () => t('tickets.rules.profile'),
    quantity: () => t('tickets.rules.quantity'),
    length: () =>
      t('tickets.rules.length', { min: minLength(values.kind, quantity >= 1 && quantity <= 500 ? quantity : 1) }),
    prefix: () => t('tickets.rules.prefix'),
    note: () => t('tickets.rules.note'),
    timeLimit: () => t('tickets.rules.timeLimit'),
    dataLimit: () => t('tickets.rules.dataLimit')
  }
  const errors: Partial<Record<TicketField, string>> = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && field in rules) errors[field as TicketField] = rules[field as TicketField]()
  }
  return { errors, input: null }
}

export type BatchState = 'sending' | 'cancelling' | 'cancelled' | 'ready' | 'incomplete'

export function batchState(b: BatchView): { state: BatchState; text: string } {
  const counts = { created: b.created, total: b.quantity }
  if (b.activity === 'sending') return { state: 'sending', text: t('tickets.state.sending', counts) }
  if (b.activity === 'cancelling') return { state: 'cancelling', text: t('tickets.state.cancelling') }
  if (b.cancelledAt !== null) {
    // Les tickets restés « créés » après une annulation sont ceux qui servaient déjà.
    const text = b.created > 0 ? t('tickets.state.cancelledUsed', { n: b.created }) : t('tickets.state.cancelled')
    return { state: 'cancelled', text }
  }
  return b.created === b.quantity
    ? { state: 'ready', text: t('tickets.state.ready') }
    : { state: 'incomplete', text: t('tickets.state.incomplete', counts) }
}

/** Au moins un ticket confirmé par le routeur, lot ni annulé ni en cours. */
export const isPrintable = (b: BatchView): boolean => b.created > 0 && b.cancelledAt === null && b.activity === null

/** Lot reçu d'un événement : remplace l'ancien, ou s'ajoute en tête s'il est nouveau. */
export function mergeBatch(batches: readonly BatchView[], next: BatchView): BatchView[] {
  return batches.some((b) => b.id === next.id) ? batches.map((b) => (b.id === next.id ? next : b)) : [next, ...batches]
}
