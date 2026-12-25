import {
  Body1,
  Body1Strong,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarBody,
  Spinner,
  Textarea,
  tokens
} from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import type { CashClosing, CashSession } from '../../../../shared/api'
import { gapText, priceText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { checkClose, type CloseForm } from '../../cash/cash-view'
import { win } from '../../win11'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  sums: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    gap: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalL}`,
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    backgroundColor: win.subtle,
    borderRadius: win.radiusControl
  },
  amount: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  missing: { color: win.critical },
  extra: { color: win.caution },
  even: { color: win.success },
  secondary: { color: win.textSecondary }
})

/** Clôture : argent compté, écart montré pendant la saisie. Définitive. */
export function CloseCashDialog(props: {
  session: CashSession
  offline: readonly string[]
  /** Relit la caisse : l'attendu a pu changer. */
  onReload: () => Promise<void>
  onClose: () => void
  onDone: (closing: CashClosing) => void
}) {
  const styles = useStyles()
  const { session, onReload } = props
  const { currency } = session
  const [form, setForm] = useState<CloseForm>({ counted: '', unused: '', comment: '' })
  const [reading, setReading] = useState(true)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { total, gap, errors, input } = checkClose(form, session)
  const set = (patch: Partial<CloseForm>): void => {
    setForm((f) => ({ ...f, ...patch }))
    setFailure(null)
  }

  // Les ventes de la dernière minute doivent être dans l'attendu avant de compter.
  useEffect(() => {
    let alive = true
    void api.cash
      .refresh()
      .then(() => onReload())
      .finally(() => {
        if (alive) setReading(false)
      })
    return () => {
      alive = false
    }
  }, [onReload])

  async function confirm(): Promise<void> {
    setChecked(true)
    if (!input || busy || reading) return
    setBusy(true)
    setFailure(null)
    const res = await api.cash.close(input)
    if (!res.ok) await onReload()
    setBusy(false)
    if (res.ok) props.onDone(res.value)
    else setFailure(errorMessage(res.code, res.detail))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('cash.close.title')}</DialogTitle>
          <DialogContent className={styles.content}>
            {props.offline.length > 0 ? (
              <MessageBar intent="warning" layout="multiline">
                <MessageBarBody>{t('cash.offline', { list: props.offline.join(', ') })}</MessageBarBody>
              </MessageBar>
            ) : null}
            <Field data-guide="cash.counted" label={t('cash.close.counted', { currency })} required validationMessage={checked ? errors.counted : undefined}>
              <Input
                autoFocus
                inputMode="decimal"
                value={form.counted}
                maxLength={20}
                onChange={(_e, d) => set({ counted: d.value })}
              />
            </Field>
            <Field
              data-guide="cash.unused"
              label={t('cash.close.unused', { currency })}
              validationMessage={errors.unused}
              hint={
                t('cash.close.unusedHint') +
                (session.carried > 0
                  ? ` ${t('cash.close.unusedBefore', { amount: priceText(session.carried, currency) })}`
                  : '')
              }
            >
              <Input
                inputMode="decimal"
                value={form.unused}
                maxLength={20}
                onChange={(_e, d) => set({ unused: d.value })}
              />
            </Field>
            <div className={styles.sums} aria-live="polite" data-guide="cash.gap">
              <Body1>{t('cash.expected')}</Body1>
              <Body1 className={styles.amount}>
                {priceText(total, currency)}
              </Body1>
              <Body1Strong>{t('cash.gap')}</Body1Strong>
              <Body1Strong
                className={mergeClasses(
                  styles.amount,
                  gap === null ? undefined : gap < 0 ? styles.missing : gap > 0 ? styles.extra : styles.even
                )}
              >
                {gap === null ? '—' : gapText(gap, currency)}
              </Body1Strong>
            </div>
            <Field
              data-guide="cash.comment"
              label={t('cash.close.comment')}
              required={gap !== null && gap !== 0}
              validationMessage={checked ? errors.comment : undefined}
            >
              <Textarea value={form.comment} maxLength={300} onChange={(_e, d) => set({ comment: d.value })} />
            </Field>
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
            {reading ? (
              <Spinner size="tiny" labelPosition="after" label={t('cash.close.reading')} style={{ justifyContent: 'flex-start' }} />
            ) : (
              <Body1 className={styles.secondary}>{t('cash.close.final')}</Body1>
            )}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              data-guide="cash.final"
              appearance="primary"
              disabled={busy || reading}
              onClick={() => void confirm()}
            >
              {t('cash.close.action')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
