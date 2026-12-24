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
  tokens
} from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import type { PppProfile } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { checkPppProfile, pppProfileForm, type PppProfileForm } from '../../pppoe/pppoe-view'
import { win } from '../../win11'

const useStyles = makeStyles({
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    alignItems: 'start'
  },
  wide: { gridColumn: '1 / -1' },
  input: { minWidth: 0, width: '100%' },
  secondary: { color: win.textSecondary }
})

/** Profil des abonnés : débit et adresses. */
export function PppProfileDialog(props: {
  routerId: number
  profile: PppProfile | null
  onClose: () => void
  onSaved: (name: string) => void
}) {
  const styles = useStyles()
  const { routerId, profile } = props
  const [form, setForm] = useState<PppProfileForm>(() => pppProfileForm(profile))
  const [pools, setPools] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { errors, input } = checkPppProfile(form, pools)
  const set = (patch: Partial<PppProfileForm>): void => {
    setForm((f) => ({ ...f, ...patch }))
    setFailure(null)
  }
  // Une adresse écrite dans Winbox reste proposée, pour ne pas être perdue.
  const remotes = form.remote === '' || pools.includes(form.remote) ? pools : [form.remote, ...pools]

  useEffect(() => {
    let alive = true
    void api.pppoe.pools({ routerId }).then((res) => {
      if (!alive) return
      if (res.ok) setPools(res.value)
      else setFailure(errorMessage(res.code, res.detail))
    })
    return () => {
      alive = false
    }
  }, [routerId])

  async function save(): Promise<void> {
    setChecked(true)
    if (!input || busy) return
    setBusy(true)
    setFailure(null)
    const res = await api.pppoe.saveProfile({ routerId, id: profile?.id ?? null, profile: input })
    setBusy(false)
    if (res.ok) props.onSaved(input.name)
    else setFailure(errorMessage(res.code, res.detail))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>
            {profile ? t('pppoe.profile.editTitle', { name: profile.name }) : t('pppoe.profile.addTitle')}
          </DialogTitle>
          <DialogContent className={styles.grid}>
            <Field
              className={styles.wide}
              label={t('profiles.dialog.name')}
              required
              validationMessage={checked ? errors.name : undefined}
            >
              <Input
                className={styles.input}
                autoFocus
                // RouterOS refuse de renommer ses propres profils.
                readOnly={profile?.builtin === true}
                value={form.name}
                maxLength={40}
                onChange={(_e, d) => set({ name: d.value })}
              />
            </Field>
            {form.advancedRate !== null ? (
              <Field className={styles.wide} label={t('profiles.dialog.rate')} hint={t('profiles.dialog.rateAdvanced')}>
                <Input className={styles.input} value={form.advancedRate} readOnly />
              </Field>
            ) : (
              <>
                <Field
                  label={t('profiles.dialog.up')}
                  hint={t('profiles.dialog.rateHint')}
                  validationMessage={checked ? errors.rateLimit : undefined}
                >
                  <Input
                    className={styles.input}
                    value={form.up}
                    maxLength={12}
                    placeholder="1M"
                    onChange={(_e, d) => set({ up: d.value })}
                  />
                </Field>
                <Field label={t('profiles.dialog.down')}>
                  <Input
                    className={styles.input}
                    value={form.down}
                    maxLength={12}
                    placeholder="5M"
                    onChange={(_e, d) => set({ down: d.value })}
                  />
                </Field>
              </>
            )}
            <Field
              label={t('pppoe.profile.local')}
              hint={t('pppoe.profile.localHint')}
              validationMessage={checked ? errors.local : undefined}
            >
              <Input
                className={styles.input}
                value={form.local}
                maxLength={100}
                onChange={(_e, d) => set({ local: d.value })}
              />
            </Field>
            <Field label={t('pppoe.profile.remote')} hint={t('pppoe.profile.remoteHint')}>
              <Dropdown
                className={styles.input}
                value={form.remote === '' ? t('pppoe.profile.remoteNone') : form.remote}
                selectedOptions={[form.remote]}
                onOptionSelect={(_e, d) => set({ remote: d.optionValue ?? '' })}
              >
                <Option value="">{t('pppoe.profile.remoteNone')}</Option>
                {remotes.map((name) => (
                  <Option key={name} value={name}>
                    {name}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            <Body1 className={`${styles.wide} ${styles.secondary}`}>
              {t(profile ? 'pppoe.profile.later' : 'pppoe.profile.single')}
            </Body1>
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
              {t('pppoe.dialog.save')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
