import {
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
import { useState, type KeyboardEvent } from 'react'
import { EXPIRE_MODES, type ExpireMode, type ProfileView, type RouterView } from '../../../../shared/api'
import type { ValidityUnit } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import {
  emptyProfileForm,
  profileFormFromView,
  validateProfile,
  type ProfileField,
  type ProfileFormValues
} from '../../profiles/profile-form'

const useStyles = makeStyles({
  surface: { maxWidth: '560px' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
    alignItems: 'start',
    columnGap: tokens.spacingHorizontalL,
    rowGap: tokens.spacingVerticalM,
    paddingTop: tokens.spacingVerticalS
  },
  wide: { gridColumn: '1 / -1' },
  input: { minWidth: 0 },
  validity: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 120px',
    columnGap: tokens.spacingHorizontalS
  },
  unit: { minWidth: 0 }
})

/** Création (`profile` nul) ou modification d'un profil. Monté seulement quand il est ouvert. */
export function ProfileDialog(props: {
  router: RouterView
  profile: ProfileView | null
  onClose: () => void
  onSaved: () => void
}) {
  const styles = useStyles()
  const { router, profile } = props
  const [values, setValues] = useState<ProfileFormValues>(() =>
    profile ? profileFormFromView(profile) : emptyProfileForm()
  )
  const [touched, setTouched] = useState<ReadonlySet<ProfileField>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const [nameTaken, setNameTaken] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const { errors, input } = validateProfile(values)
  const shown = (field: ProfileField): string | undefined => {
    if (field === 'name' && nameTaken) return errorMessage('PROFILE_EXISTS')
    return submitted || touched.has(field) ? errors[field] : undefined
  }
  const touch = (field: ProfileField) => () => setTouched((s) => new Set(s).add(field))
  const update = (patch: Partial<ProfileFormValues>): void => {
    setValues((v) => ({ ...v, ...patch }))
    if ('name' in patch) setNameTaken(false)
  }
  // Les secondes n'existent que dans des profils faits ailleurs.
  const units: ValidityUnit[] = values.unit === 's' ? ['s', 'm', 'h', 'd'] : ['m', 'h', 'd']

  async function save(): Promise<void> {
    if (saving) return
    setSubmitted(true)
    if (!input) return
    setSaving(true)
    setFailure(null)
    const res = profile
      ? await api.profiles.update({ routerId: router.id, id: profile.id, profile: input })
      : await api.profiles.create({ routerId: router.id, profile: input })
    setSaving(false)
    if (res.ok) props.onSaved()
    else if (res.code === 'PROFILE_EXISTS') setNameTaken(true)
    else setFailure(errorMessage(res.code, res.detail))
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault()
      void save()
    }
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open ? undefined : props.onClose())}>
      <DialogSurface className={styles.surface} onKeyDown={onKeyDown}>
        <DialogBody>
          <DialogTitle>
            {t(profile ? 'profiles.dialog.editTitle' : 'profiles.dialog.addTitle', { router: router.name })}
          </DialogTitle>
          <DialogContent className={styles.grid}>
            {profile?.script === 'mikhmon' || profile?.script === 'other' ? (
              <MessageBar className={styles.wide} intent="warning" layout="multiline">
                <MessageBarBody>{t(`profiles.dialog.replaces.${profile.script}`)}</MessageBarBody>
              </MessageBar>
            ) : null}
            <Field data-guide="profiles.name" className={styles.wide} label={t('profiles.dialog.name')} required validationMessage={shown('name')}>
              <Input
                className={styles.input}
                value={values.name}
                maxLength={40}
                autoFocus
                onChange={(_e, d) => update({ name: d.value })}
                onBlur={touch('name')}
              />
            </Field>
            {values.advancedRate !== null ? (
              <Field data-guide="profiles.rate" className={styles.wide} label={t('profiles.dialog.rate')} hint={t('profiles.dialog.rateAdvanced')}>
                <Input className={styles.input} value={values.advancedRate} readOnly />
              </Field>
            ) : (
              <>
                <Field
                  data-guide="profiles.rate"
                  label={t('profiles.dialog.up')}
                  hint={t('profiles.dialog.rateHint')}
                  validationMessage={shown('rateLimit')}
                >
                  <Input
                    className={styles.input}
                    value={values.up}
                    maxLength={12}
                    placeholder="1M"
                    onChange={(_e, d) => update({ up: d.value })}
                  />
                </Field>
                <Field data-guide="profiles.rate" label={t('profiles.dialog.down')}>
                  <Input
                    className={styles.input}
                    value={values.down}
                    maxLength={12}
                    placeholder="2M"
                    onChange={(_e, d) => update({ down: d.value })}
                    onBlur={touch('rateLimit')}
                  />
                </Field>
              </>
            )}
            <Field
              data-guide="profiles.price"
              label={t('profiles.dialog.price', { currency: router.currency })}
              required
              validationMessage={shown('price')}
            >
              <Input
                className={styles.input}
                value={values.price}
                maxLength={14}
                inputMode="numeric"
                onChange={(_e, d) => update({ price: d.value })}
                onBlur={touch('price')}
              />
            </Field>
            <Field
              data-guide="profiles.shared"
              label={t('profiles.dialog.sharedUsers')}
              hint={t('profiles.dialog.sharedUsersHint')}
              validationMessage={shown('sharedUsers')}
            >
              <Input
                className={styles.input}
                value={values.sharedUsers}
                maxLength={5}
                inputMode="numeric"
                onChange={(_e, d) => update({ sharedUsers: d.value })}
                onBlur={touch('sharedUsers')}
              />
            </Field>
            <Field data-guide="profiles.expire" className={styles.wide} label={t('profiles.dialog.expire')}>
              <Dropdown
                value={t(`profiles.expire.${values.expire}`)}
                selectedOptions={[values.expire]}
                onOptionSelect={(_e, d) => d.optionValue && update({ expire: d.optionValue as ExpireMode })}
              >
                {EXPIRE_MODES.map((mode) => (
                  <Option key={mode} value={mode}>
                    {t(`profiles.expire.${mode}`)}
                  </Option>
                ))}
              </Dropdown>
            </Field>
            {values.expire !== 'none' ? (
              <Field
                className={styles.wide}
                data-guide="profiles.validity"
                label={t('profiles.dialog.validity')}
                hint={t('profiles.dialog.validityHint')}
                required
                validationMessage={shown('validity')}
              >
                <div className={styles.validity}>
                  <Input
                    className={styles.input}
                    aria-label={t('profiles.dialog.validity')}
                    value={values.validity}
                    maxLength={5}
                    inputMode="numeric"
                    onChange={(_e, d) => update({ validity: d.value })}
                    onBlur={touch('validity')}
                  />
                  <Dropdown
                    className={styles.unit}
                    aria-label={t('profiles.dialog.unit')}
                    value={t(`profiles.units.${values.unit}`)}
                    selectedOptions={[values.unit]}
                    onOptionSelect={(_e, d) => d.optionValue && update({ unit: d.optionValue as ValidityUnit })}
                  >
                    {units.map((unit) => (
                      <Option key={unit} value={unit}>
                        {t(`profiles.units.${unit}`)}
                      </Option>
                    ))}
                  </Dropdown>
                </div>
              </Field>
            ) : null}
            <div className={styles.wide} data-guide="profiles.lock">
              <Switch
                label={t('profiles.dialog.lockMac')}
                checked={values.lockMac}
                onChange={(_e, d) => update({ lockMac: d.checked })}
              />
            </div>
            {failure ? (
              <MessageBar className={styles.wide} intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              appearance="primary"
              disabled={saving}
              title={t('routers.dialog.shortcut')}
              onClick={() => void save()}
            >
              {t(saving ? 'profiles.dialog.saving' : 'profiles.dialog.save')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
