import {
  Field,
  Input,
  makeStyles,
  Switch,
  Toast,
  ToastTitle,
  tokens,
  useToastController
} from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import type { AppInfo, UiSettings } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { SettingsPatchSchema } from '../../../../shared/schemas'
import { api } from '../../api'
import { TOASTER_ID } from '../../toaster'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXL, maxWidth: '480px' }
})

export function AppearanceTab() {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [settings, setSettings] = useState<UiSettings | null>(null)
  const [businessName, setBusinessName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)

  useEffect(() => {
    void Promise.all([api.app.info(), api.settings.get()]).then(([i, s]) => {
      if (i.ok) setInfo(i.value)
      if (s.ok) {
        setSettings(s.value)
        setBusinessName(s.value.businessName)
      }
    })
  }, [])

  function notify(title: string, intent: 'success' | 'error'): void {
    dispatchToast(
      <Toast>
        <ToastTitle>{title}</ToastTitle>
      </Toast>,
      { intent, timeout: 2500 }
    )
  }

  async function save(patch: Partial<UiSettings>): Promise<void> {
    const res = await api.settings.set(patch)
    if (!res.ok) {
      notify(errorMessage(res.code, res.detail), 'error')
      return
    }
    setSettings(res.value)
    setBusinessName(res.value.businessName)
    notify(t('settings.saved'), 'success')
  }

  function saveBusinessName(): void {
    if (!settings) return
    const parsed = SettingsPatchSchema.safeParse({ businessName })
    if (!parsed.success) {
      setNameError(t('settings.appearance.businessNameInvalid'))
      return
    }
    setNameError(null)
    if (parsed.data.businessName === settings.businessName) {
      setBusinessName(settings.businessName)
      return
    }
    void save({ businessName })
  }

  if (!info || !settings) return null

  return (
    <div className={styles.root}>
      <Field hint={info.micaSupported ? undefined : t('settings.appearance.micaUnavailable')}>
        <Switch
          label={t('settings.appearance.mica')}
          checked={settings.mica && info.micaSupported}
          disabled={!info.micaSupported}
          onChange={(_e, data) => void save({ mica: data.checked })}
        />
      </Field>
      <Field
        label={t('settings.appearance.businessName')}
        hint={t('settings.appearance.businessNameHint')}
        validationState={nameError ? 'error' : 'none'}
        validationMessage={nameError ?? undefined}
      >
        <Input
          value={businessName}
          maxLength={60}
          onChange={(_e, data) => setBusinessName(data.value)}
          onBlur={saveBusinessName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </Field>
    </div>
  )
}
