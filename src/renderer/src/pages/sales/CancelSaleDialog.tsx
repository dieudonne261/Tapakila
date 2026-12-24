import {
  Body1,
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
import { useState } from 'react'
import type { SaleView } from '../../../../shared/api'
import { priceText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { SaleCancelSchema } from '../../../../shared/schemas'
import { api } from '../../api'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM }
})

/** Annuler une vente : définitif, avec un motif. */
export function CancelSaleDialog(props: { sale: SaleView; onClose: () => void; onDone: () => void }) {
  const styles = useStyles()
  const { sale } = props
  const [reason, setReason] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const input = SaleCancelSchema.safeParse({ id: sale.id, reason })

  async function confirm(): Promise<void> {
    setChecked(true)
    if (!input.success || busy) return
    setBusy(true)
    const res = await api.sales.cancel(input.data)
    setBusy(false)
    if (res.ok) props.onDone()
    else setFailure(errorMessage(res.code, res.detail))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('sales.cancel.title')}</DialogTitle>
          <DialogContent className={styles.content}>
            <Body1>{t('sales.cancel.message', { code: sale.code, price: priceText(sale.price, sale.currency) })}</Body1>
            <Field
              label={t('sales.cancel.reason')}
              required
              validationMessage={checked && !input.success ? t('sales.cancel.reasonRule') : undefined}
            >
              <Input
                autoFocus
                value={reason}
                maxLength={100}
                onChange={(_e, d) => setReason(d.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void confirm()
                }}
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
              {t('sales.cancel.keep')}
            </Button>
            <Button appearance="primary" disabled={busy} onClick={() => void confirm()}>
              {t('sales.cancel.confirm')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
