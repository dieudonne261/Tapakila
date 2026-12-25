import {
  Body1,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Dropdown,
  Field,
  Input,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Option,
  Switch,
  tokens
} from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import type { RouterView, Subscriber } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { checkSubscriber, randomPassword, subscriberForm, type SubscriberField, type SubscriberForm } from '../../pppoe/pppoe-view'

const useStyles = makeStyles({
  surface: { maxWidth: '640px' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    alignItems: 'start'
  },
  wide: { gridColumn: '1 / -1' },
  // Champs Fluent : largeur minimale par défaut trop grande pour deux colonnes.
  input: { minWidth: 0, width: '100%' },
  stack: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  generate: { fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 }
})

/** Nouvel abonné, ou modification. Un mot de passe choisi est montré une dernière fois avant la fermeture. */
export function SubscriberDialog(props: {
  router: RouterView
  subscriber: Subscriber | null
  today: string
  onClose: () => void
  onSaved: (name: string) => void
}) {
  const styles = useStyles()
  const { router, subscriber } = props
  const mode = subscriber ? 'edit' : 'new'
  const [form, setForm] = useState<SubscriberForm>(() => subscriberForm(subscriber, props.today))
  const [profiles, setProfiles] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [reveal, setReveal] = useState<{ name: string; password: string } | null>(null)
  const { errors, values } = checkSubscriber(form, mode, router.currency)
  const shown = (field: SubscriberField): string | undefined => (checked ? errors[field] : undefined)
  const set = (patch: Partial<SubscriberForm>): void => {
    setForm((f) => ({ ...f, ...patch }))
    setFailure(null)
  }

  useEffect(() => {
    let alive = true
    void api.pppoe.profiles({ routerId: router.id }).then((res) => {
      if (!alive) return
      if (res.ok) setProfiles(res.value.map((p) => p.name))
      else setFailure(errorMessage(res.code, res.detail))
    })
    return () => {
      alive = false
    }
  }, [router.id])

  async function save(): Promise<void> {
    setChecked(true)
    if (!values || busy) return
    setBusy(true)
    setFailure(null)
    const { name, password, ...fields } = values
    const input = { routerId: router.id, ...fields }
    const res = subscriber?.id
      ? await api.pppoe.update({ ...input, id: subscriber.id, name, password })
      : await api.pppoe.create({ ...input, name, password: password ?? '' })
    setBusy(false)
    if (!res.ok) setFailure(errorMessage(res.code, res.detail))
    else if (password === null) props.onSaved(name)
    else setReveal({ name, password })
  }

  if (reveal) {
    return (
      <Dialog open modalType="alert">
        <DialogSurface>
          <DialogBody>
            <DialogTitle>
              {t(mode === 'new' ? 'pppoe.dialog.createdTitle' : 'pppoe.dialog.changedTitle', { name: reveal.name })}
            </DialogTitle>
            <DialogContent className={styles.stack}>
              <Body1>{t('pppoe.dialog.once')}</Body1>
              <Field label={t('pppoe.dialog.name')}>
                <Input readOnly value={reveal.name} onFocus={(e) => e.currentTarget.select()} />
              </Field>
              <Field label={t('pppoe.dialog.password')}>
                <Input readOnly value={reveal.password} onFocus={(e) => e.currentTarget.select()} />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" onClick={() => props.onSaved(reveal.name)}>
                {t('pppoe.dialog.close')}
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    )
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>
            {subscriber ? t('pppoe.dialog.editTitle', { name: subscriber.name }) : t('pppoe.dialog.addTitle')}
          </DialogTitle>
          <DialogContent className={styles.grid}>
            {mode === 'new' ? (
              <Field data-guide="pppoe.name" className={styles.wide} label={t('pppoe.dialog.name')} required validationMessage={shown('name')}>
                <Input
                  className={styles.input}
                  autoFocus
                  value={form.name}
                  maxLength={40}
                  onChange={(_e, d) => set({ name: d.value })}
                />
              </Field>
            ) : null}
            <Field
              className={styles.wide}
              data-guide="pppoe.password"
              label={t(mode === 'new' ? 'pppoe.dialog.password' : 'pppoe.dialog.newPassword')}
              required={mode === 'new'}
              hint={mode === 'edit' ? t('pppoe.dialog.newPasswordHint') : undefined}
              validationMessage={shown('password')}
            >
              <Input
                className={styles.input}
                value={form.password}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                onChange={(_e, d) => set({ password: d.value })}
                contentAfter={
                  <Button className={styles.generate} size="small" onClick={() => set({ password: randomPassword() })}>
                    {t('pppoe.dialog.generate')}
                  </Button>
                }
              />
            </Field>
            <Field
              label={t('pppoe.dialog.profile')}
              required
              hint={mode === 'edit' ? t('pppoe.dialog.profileHint') : undefined}
              validationMessage={shown('profile')}
            >
              <Dropdown
                className={styles.input}
                value={form.profile}
                selectedOptions={[form.profile]}
                onOptionSelect={(_e, d) => set({ profile: d.optionValue ?? '' })}
              >
                {profiles.map((name) => (
                  <Option key={name} value={name}>
                    {name}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Field label={t('pppoe.dialog.address')} hint={t('pppoe.dialog.addressHint')} validationMessage={shown('address')}>
              <Input
                className={styles.input}
                value={form.address}
                maxLength={15}
                onChange={(_e, d) => set({ address: d.value })}
              />
            </Field>
            <div className={styles.wide} data-guide="pppoe.tracking">
              <Switch
                label={t('pppoe.dialog.tracking')}
                checked={form.tracked}
                onChange={(_e, d) => set({ tracked: d.checked })}
              />
            </div>
            {form.tracked ? (
              <>
                <Field
                  data-guide="pppoe.tracking"
                  label={t('pppoe.dialog.monthly', { currency: router.currency })}
                  required
                  validationMessage={shown('monthly')}
                >
                  <Input
                    className={styles.input}
                    inputMode="numeric"
                    value={form.monthly}
                    maxLength={20}
                    onChange={(_e, d) => set({ monthly: d.value })}
                  />
                </Field>
                <Field data-guide="pppoe.tracking" label={t('pppoe.dialog.dueOn')} required validationMessage={shown('dueOn')}>
                  <Input
                    className={styles.input}
                    type="date"
                    value={form.dueOn}
                    onChange={(_e, d) => set({ dueOn: d.value })}
                  />
                </Field>
                <Field label={t('pppoe.dialog.phone')} hint={t('pppoe.dialog.addressHint')} validationMessage={shown('phone')}>
                  <Input
                    className={styles.input}
                    inputMode="tel"
                    value={form.phone}
                    maxLength={30}
                    onChange={(_e, d) => set({ phone: d.value })}
                  />
                </Field>
              </>
            ) : subscriber?.tracking ? (
              <Body1 className={styles.wide}>{t('pppoe.dialog.stopTracking')}</Body1>
            ) : null}
            {failure ? (
              <MessageBar className={styles.wide} intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button appearance="primary" disabled={busy} onClick={() => void save()}>
              {t(mode === 'new' ? 'pppoe.dialog.create' : 'pppoe.dialog.save')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
