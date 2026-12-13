import { Field, Input, makeStyles, Switch, Toast, ToastTitle, useToastController } from '@fluentui/react-components'
import { Building24Regular, WindowBrush24Regular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import type { AppInfo, UiSettings } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { SettingsPatchSchema } from '../../../../shared/schemas'
import { api } from '../../api'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { publishBusinessName } from '../../hooks/useIdentity'
import { TOASTER_ID } from '../../toaster'

const useStyles = makeStyles({
  name: { width: '280px' }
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
    publishBusinessName(res.value.businessName)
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
    <SettingsGroup>
      <SettingsCard
        icon={<WindowBrush24Regular />}
        title={t('settings.appearance.mica')}
        description={t(
          info.micaSupported ? 'settings.appearance.micaDescription' : 'settings.appearance.micaUnavailable'
        )}
        control={
          <Switch
            aria-label={t('settings.appearance.mica')}
            // Comme Paramètres : l'état écrit à gauche de l'interrupteur.
            label={t(settings.mica && info.micaSupported ? 'common.on' : 'common.off')}
            labelPosition="before"
            checked={settings.mica && info.micaSupported}
            disabled={!info.micaSupported}
            onChange={(_e, data) => void save({ mica: data.checked })}
          />
        }
      />
      <SettingsCard
        icon={<Building24Regular />}
        title={t('settings.appearance.businessName')}
        description={t('settings.appearance.businessNameHint')}
        control={
          <Field
            className={styles.name}
            validationState={nameError ? 'error' : 'none'}
            validationMessage={nameError ?? undefined}
          >
            <Input
              aria-label={t('settings.appearance.businessName')}
              value={businessName}
              maxLength={60}
              onChange={(_e, data) => setBusinessName(data.value)}
              onBlur={saveBusinessName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
          </Field>
        }
      />
    </SettingsGroup>
  )
}
