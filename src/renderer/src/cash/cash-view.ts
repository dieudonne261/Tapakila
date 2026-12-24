// Logique sans React de l'écran Caisse.
import type { CashCloseInput, CashMoveKind } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { CashCloseSchema, CashMoveSchema } from '../../../shared/schemas'

const MAX_AMOUNT = 1_000_000_000

/** « 20 000 », « 20.000 Ar » → 20000 ; `null` : pas un nombre entier d'ariary. */
export function parseAmount(text: string): number | null {
  const plain = text.trim().replace(/\s*ar$/i, '')
  // Séparateurs acceptés seulement par groupes de trois chiffres : « 1.5 » n'est pas 15.
  if (!/^(?:\d+|\d{1,3}(?:[\s.]\d{3})+)$/.test(plain)) return null
  const amount = Number(plain.replace(/\D/g, ''))
  return amount <= MAX_AMOUNT ? amount : null
}

export interface CloseForm {
  counted: string
  unused: string
  comment: string
}

/** `total` : attendu avec les tickets pas encore utilisés. `gap` : `null` tant que les montants ne sont pas lisibles. */
export function checkClose(
  form: CloseForm,
  expected: number
): {
  total: number
  gap: number | null
  errors: Partial<Record<keyof CloseForm, string>>
  input: CashCloseInput | null
} {
  const counted = parseAmount(form.counted)
  const unused = form.unused.trim() === '' ? 0 : parseAmount(form.unused)
  const errors: Partial<Record<keyof CloseForm, string>> = {}
  if (counted === null) errors.counted = t('cash.amountRule')
  if (unused === null) errors.unused = t('cash.amountRule')
  const total = expected + (unused ?? 0)
  if (counted === null || unused === null) return { total, gap: null, errors, input: null }
  const gap = Math.round((counted - total) * 100) / 100
  if (gap !== 0 && form.comment.trim() === '') errors.comment = t('cash.close.commentRule')
  const input = CashCloseSchema.safeParse({ counted, unused, comment: form.comment, expected })
  return { total, gap, errors, input: errors.comment === undefined && input.success ? input.data : null }
}

export function checkMove(
  kind: CashMoveKind,
  form: { amount: string; reason: string }
): { errors: { amount?: string; reason?: string }; input: { kind: CashMoveKind; amount: number; reason: string } | null } {
  const parsed = CashMoveSchema.safeParse({ kind, amount: parseAmount(form.amount), reason: form.reason })
  if (parsed.success) return { errors: {}, input: parsed.data }
  const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]))
  return {
    input: null,
    errors: {
      ...(fields.has('amount') ? { amount: t('cash.move.amountRule') } : {}),
      ...(fields.has('reason') ? { reason: t('cash.move.reasonRule') } : {})
    }
  }
}
