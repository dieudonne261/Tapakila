// Logique sans React de l'écran Caisse.
import type { CashCloseInput, CashFigures, CashMoveKind } from '../../../shared/api'
import { amountRule, parseAmount } from '../../../shared/currency'
import { t } from '../../../shared/i18n'
import { CashCloseSchema, CashMoveSchema } from '../../../shared/schemas'

export interface CloseForm {
  counted: string
  unused: string
  comment: string
}

/** `total` : attendu avec les tickets pas encore utilisés. `gap` : `null` tant que les montants ne sont pas lisibles. */
export function checkClose(
  form: CloseForm,
  { expected, currency }: Pick<CashFigures, 'expected' | 'currency'>
): {
  total: number
  gap: number | null
  errors: Partial<Record<keyof CloseForm, string>>
  input: CashCloseInput | null
} {
  const counted = parseAmount(form.counted, currency)
  const unused = form.unused.trim() === '' ? 0 : parseAmount(form.unused, currency)
  const errors: Partial<Record<keyof CloseForm, string>> = {}
  if (counted === null) errors.counted = amountRule(currency)
  if (unused === null) errors.unused = amountRule(currency)
  // Arrondi : 0,1 + 0,2 ne doit pas montrer un écart.
  const total = Math.round((expected + (unused ?? 0)) * 100) / 100
  if (counted === null || unused === null) return { total, gap: null, errors, input: null }
  const gap = Math.round((counted - total) * 100) / 100
  if (gap !== 0 && form.comment.trim() === '') errors.comment = t('cash.close.commentRule')
  const input = CashCloseSchema.safeParse({ counted, unused, comment: form.comment, expected })
  return { total, gap, errors, input: errors.comment === undefined && input.success ? input.data : null }
}

export function checkMove(
  kind: CashMoveKind,
  form: { amount: string; reason: string },
  currency: string
): { errors: { amount?: string; reason?: string }; input: { kind: CashMoveKind; amount: number; reason: string } | null } {
  const parsed = CashMoveSchema.safeParse({ kind, amount: parseAmount(form.amount, currency), reason: form.reason })
  if (parsed.success) return { errors: {}, input: parsed.data }
  const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]))
  return {
    input: null,
    errors: {
      ...(fields.has('amount') ? { amount: t('cash.move.amountRule', { rule: amountRule(currency) }) } : {}),
      ...(fields.has('reason') ? { reason: t('cash.move.reasonRule') } : {})
    }
  }
}
