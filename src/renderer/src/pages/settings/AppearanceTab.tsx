import {
  Dropdown,
  Field,
  Input,
  makeStyles,
  Option,
  Switch,
  Toast,
  ToastTitle,
  useToastController
} from '@fluentui/react-components'
import { Building24Regular, DarkTheme20Regular, WindowBrush24Regular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import { THEME_MODES, type AppInfo, type ThemeMode, type UiSettings } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { SettingsPatchSchema } from '../../../../shared/schemas'
import { api } from '../../api'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { updateSettings, useUiSettings } from '../../hooks/useUiSettings'
import { TOASTER_ID } from '../../toaster'

const useStyles = makeStyles({
  control: { width: '280px' },
  themeIcon: { fontSize: '24px' }
})

export function AppearanceTab() {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const settings = useUiSettings()
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [businessName, setBusinessName] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)

  useEffect(() => {
    void api.app.info().then((res) => res.ok && setInfo(res.value))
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
    const res = await updateSettings(patch)
    if (!res.ok) {
      notify(errorMessage(res.code, res.detail), 'error')
      return
    }
    setBusinessName(null)
    notify(t('settings.saved'), 'success')
  }

  function saveBusinessName(): void {
    if (!settings || businessName === null) return
    const parsed = SettingsPatchSchema.safeParse({ businessName })
    if (!parsed.success) {
      setNameError(t('settings.appearance.businessNameInvalid'))
      return
    }
    setNameError(null)
    if (parsed.data.businessName === settings.businessName) {
      setBusinessName(null)
      return
    }
    void save({ businessName })
  }

  if (!info || !settings) return null

  return (
    <SettingsGroup>
      <SettingsCard
        icon={<DarkTheme20Regular className={styles.themeIcon} />}
        title={t('settings.appearance.theme')}
        description={t('settings.appearance.themeDescription')}
        control={
          <Dropdown
            className={styles.control}
            aria-label={t('settings.appearance.theme')}
            value={t(`theme.${settings.theme}`)}
            selectedOptions={[settings.theme]}
            onOptionSelect={(_e, data) => {
              if (data.optionValue && data.optionValue !== settings.theme) {
                void save({ theme: data.optionValue as ThemeMode })
              }
            }}
          >
            {THEME_MODES.map((mode) => (
              <Option key={mode} value={mode}>
                {t(`theme.${mode}`)}
              </Option>
            ))}
          </Dropdown>
        }
      />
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
            className={styles.control}
            validationState={nameError ? 'error' : 'none'}
            validationMessage={nameError ?? undefined}
          >
            <Input
              aria-label={t('settings.appearance.businessName')}
              value={businessName ?? settings.businessName}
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
