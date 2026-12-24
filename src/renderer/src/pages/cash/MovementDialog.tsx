import {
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
  MessageBar,
  MessageBarBody,
  tokens
} from '@fluentui/react-components'
import { useState, type KeyboardEvent } from 'react'
import type { CashMoveKind } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { checkMove } from '../../cash/cash-view'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM }
})

/** Argent ajouté au tiroir ou retiré, hors ventes de tickets. */
export function MovementDialog(props: {
  kind: CashMoveKind
  currency: string
  onClose: () => void
  onDone: () => void
}) {
  const styles = useStyles()
  const entry = props.kind === 'in'
  const [form, setForm] = useState({ amount: '', reason: '' })
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { errors, input } = checkMove(props.kind, form, props.currency)

  async function save(): Promise<void> {
    setChecked(true)
    if (!input || busy) return
    setBusy(true)
    const res = await api.cash.move(input)
    setBusy(false)
    if (res.ok) props.onDone()
    else setFailure(errorMessage(res.code, res.detail))
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Enter') void save()
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t(entry ? 'cash.move.titleIn' : 'cash.move.titleOut')}</DialogTitle>
          <DialogContent className={styles.content}>
            <Field label={t('cash.move.amount', { currency: props.currency })} required validationMessage={checked ? errors.amount : undefined}>
              <Input
                autoFocus
                inputMode="decimal"
                value={form.amount}
                maxLength={20}
                onChange={(_e, d) => setForm((f) => ({ ...f, amount: d.value }))}
                onKeyDown={onKeyDown}
              />
            </Field>
            <Field label={t('cash.move.reason')} required validationMessage={checked ? errors.reason : undefined}>
              <Input
                value={form.reason}
                maxLength={100}
                placeholder={t(entry ? 'cash.move.reasonIn' : 'cash.move.reasonOut')}
                onChange={(_e, d) => setForm((f) => ({ ...f, reason: d.value }))}
                onKeyDown={onKeyDown}
              />
            </Field>
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button appearance="primary" disabled={busy} onClick={() => void save()}>
              {t('cash.move.save')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
