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
  MessageBar,
  MessageBarBody,
  Switch,
  tokens
} from '@fluentui/react-components'
import { useState } from 'react'
import type { RouterView, Subscriber, SubscriberList } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { checkPay, dateText } from '../../pppoe/pppoe-view'
import { win } from '../../win11'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  sums: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    backgroundColor: win.subtle,
    borderRadius: win.radiusControl
  },
  secondary: { color: win.textSecondary }
})

/** Paiement d'un ou plusieurs mois. La nouvelle échéance est montrée avant de valider. */
export function PayDialog(props: {
  router: RouterView
  subscriber: Subscriber
  list: SubscriberList
  onClose: () => void
  /** `warning` : paiement gardé, mais la connexion n'a pas pu être réactivée. */
  onPaid: (warning: string | null) => void
  /** Relit la liste : l'échéance a pu changer. */
  onReload: () => Promise<unknown>
}) {
  const styles = useStyles()
  const { router, subscriber, list } = props
  const [form, setForm] = useState<{ months: string; amount: string | null }>({ months: '1', amount: null })
  const [resume, setResume] = useState(true)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { amount, dueOn, restart, errors, input } = checkPay(subscriber, form, list.today, router.currency)
  const suspended = subscriber.state === 'suspended'
  const inCash = list.cashOpen && (input?.amount ?? 1) > 0
  const set = (patch: Partial<typeof form>): void => {
    setForm((f) => ({ ...f, ...patch }))
    setFailure(null)
  }

  async function pay(): Promise<void> {
    setChecked(true)
    if (!input || busy) return
    setBusy(true)
    setFailure(null)
    const res = await api.pppoe.pay(input)
    if (!res.ok) {
      await props.onReload()
      setBusy(false)
      setFailure(errorMessage(res.code, res.detail))
      return
    }
    let warning: string | null = null
    if (suspended && resume && subscriber.id !== null) {
      const { id, name } = subscriber
      const resumed = await api.pppoe.setEnabled({ routerId: router.id, id, name, enabled: true })
      if (!resumed.ok) warning = errorMessage(resumed.code, resumed.detail)
    }
    props.onPaid(warning)
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('pppoe.pay.title', { name: subscriber.name })}</DialogTitle>
          <DialogContent className={styles.content}>
            <Field data-guide="pppoe.months" label={t('pppoe.pay.months')} required validationMessage={errors.months}>
              <Input
                autoFocus
                type="number"
                min={1}
                max={12}
                value={form.months}
                onChange={(_e, d) => set({ months: d.value })}
              />
            </Field>
            <Field
              data-guide="pppoe.months"
              label={t('pppoe.pay.amount', { currency: router.currency })}
              required
              validationMessage={checked || form.amount !== null ? errors.amount : undefined}
            >
              <Input inputMode="decimal" value={amount} maxLength={20} onChange={(_e, d) => set({ amount: d.value })} />
            </Field>
            <div className={styles.sums} aria-live="polite" data-guide="pppoe.due">
              <Body1 className={styles.secondary}>
                {t('pppoe.pay.dueBefore', { date: dateText(subscriber.tracking?.dueOn ?? '') })}
              </Body1>
              <Body1Strong>{t('pppoe.pay.due', { date: dueOn === null ? '—' : dateText(dueOn) })}</Body1Strong>
              {restart ? <Body1>{t('pppoe.pay.restart')}</Body1> : null}
            </div>
            {suspended ? (
              subscriber.id === null ? (
                <Body1>{t('pppoe.pay.resumeOffline')}</Body1>
              ) : (
                <Switch label={t('pppoe.pay.resume')} checked={resume} onChange={(_e, d) => setResume(d.checked)} />
              )
            ) : null}
            <MessageBar data-guide="pppoe.cash" intent={inCash ? 'success' : 'warning'} layout="multiline">
              <MessageBarBody>{t(inCash ? 'pppoe.pay.inCash' : 'pppoe.pay.notInCash')}</MessageBarBody>
            </MessageBar>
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
            <Button appearance="primary" disabled={busy} onClick={() => void pay()}>
              {t('pppoe.pay.confirm')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
