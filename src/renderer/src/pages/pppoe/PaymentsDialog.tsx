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
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  tokens
} from '@fluentui/react-components'
import { useCallback, useEffect, useState } from 'react'
import type { Subscriber, SubscriberPayment } from '../../../../shared/api'
import { clockText, priceText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { SaleCancelSchema } from '../../../../shared/schemas'
import { api } from '../../api'
import { dateText } from '../../pppoe/pppoe-view'
import { win } from '../../win11'

const useStyles = makeStyles({
  surface: { maxWidth: '820px' },
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  table: { maxHeight: '320px', overflowY: 'auto' },
  secondary: { color: win.textSecondary },
  cancelled: { textDecorationLine: 'line-through', color: win.textSecondary }
})

/** Historique des paiements ; le dernier s'annule, avec un motif. */
export function PaymentsDialog(props: {
  subscriberId: number
  subscriber: Subscriber
  onClose: () => void
  onCancelled: (message: string) => void
}) {
  const styles = useStyles()
  const { subscriberId } = props
  const [payments, setPayments] = useState<SubscriberPayment[] | null>(null)
  const [cancelling, setCancelling] = useState<SubscriberPayment | null>(null)
  const [reason, setReason] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const input = SaleCancelSchema.safeParse({ id: cancelling?.id, reason })

  const load = useCallback(async (): Promise<void> => {
    const res = await api.pppoe.payments({ subscriberId })
    if (res.ok) setPayments(res.value)
    else setFailure(errorMessage(res.code, res.detail))
  }, [subscriberId])
  useEffect(() => void load(), [load])

  async function cancel(): Promise<void> {
    setChecked(true)
    if (!input.success || busy) return
    setBusy(true)
    setFailure(null)
    const res = await api.pppoe.cancelPayment(input.data)
    await load()
    setBusy(false)
    if (!res.ok) return setFailure(errorMessage(res.code, res.detail))
    setCancelling(null)
    setReason('')
    setChecked(false)
    props.onCancelled(t(res.value.dueRestored ? 'pppoe.done.cancelled' : 'pppoe.payments.dueKept'))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>{t('pppoe.payments.title', { name: props.subscriber.name })}</DialogTitle>
          <DialogContent className={styles.content}>
            {payments?.length === 0 ? <Body1 className={styles.secondary}>{t('pppoe.payments.empty')}</Body1> : null}
            {payments && payments.length > 0 ? (
              <div className={styles.table}>
                <Table aria-label={t('pppoe.history')}>
                  <TableHeader>
                    <TableRow>
                      <TableHeaderCell>{t('pppoe.columns.paidAt')}</TableHeaderCell>
                      <TableHeaderCell>{t('pppoe.columns.months')}</TableHeaderCell>
                      <TableHeaderCell>{t('pppoe.columns.amount')}</TableHeaderCell>
                      <TableHeaderCell>{t('pppoe.columns.until')}</TableHeaderCell>
                      <TableHeaderCell>{t('pppoe.columns.cash')}</TableHeaderCell>
                      <TableHeaderCell>{t('pppoe.columns.actions')}</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((p) => {
                      const struck = p.cancelReason === null ? undefined : styles.cancelled
                      return (
                        <TableRow key={p.id}>
                          <TableCell className={struck}>{clockText(p.paidAt)}</TableCell>
                          <TableCell className={struck}>{p.months}</TableCell>
                          <TableCell className={struck}>{priceText(p.amount, p.currency)}</TableCell>
                          <TableCell className={struck}>{dateText(p.dueAfter)}</TableCell>
                          <TableCell className={p.cancelReason === null ? undefined : styles.secondary}>
                            {p.cancelReason === null
                              ? t(`pppoe.cash.${p.cash}`)
                              : t('pppoe.payments.cancelled', { reason: p.cancelReason })}
                          </TableCell>
                          <TableCell>
                            {p.cancellable && cancelling === null ? (
                              <Button onClick={() => setCancelling(p)}>{t('common.cancel')}</Button>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : null}
            {cancelling ? (
              <>
                <Body1>
                  {t('pppoe.payments.cancelMessage', {
                    amount: priceText(cancelling.amount, cancelling.currency),
                    date: clockText(cancelling.paidAt),
                    due: dateText(cancelling.dueBefore)
                  })}{' '}
                  {cancelling.cash === 'open' ? t('pppoe.payments.cashOpen') : null}
                  {cancelling.cash === 'closed' ? t('pppoe.payments.cashClosed') : null}
                </Body1>
                <Field
                  label={t('sales.cancel.reason')}
                  required
                  validationMessage={checked && !input.success ? t('sales.cancel.reasonRule') : undefined}
                >
                  <Input autoFocus value={reason} maxLength={100} onChange={(_e, d) => setReason(d.value)} />
                </Field>
              </>
            ) : null}
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('pppoe.payments.close')}
            </Button>
            {cancelling ? (
              <Button appearance="primary" disabled={busy} onClick={() => void cancel()}>
                {t('pppoe.payments.cancel')}
              </Button>
            ) : null}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
