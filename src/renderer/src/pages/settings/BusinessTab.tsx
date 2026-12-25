import { Toast, ToastTitle, useToastController } from '@fluentui/react-components'
import { Building24Regular, Image24Regular, Money24Regular } from '@fluentui/react-icons'
import type { UiSettings } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { SettingsPatchSchema } from '../../../../shared/schemas'
import { LogoPicker } from '../../components/LogoPicker'
import { SavedInput } from '../../components/SavedInput'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { updateSettings, useUiSettings } from '../../hooks/useUiSettings'
import { TOASTER_ID } from '../../toaster'

const parse =
  (key: 'businessName' | 'currency') =>
  (text: string): string | null =>
    SettingsPatchSchema.safeParse({ [key]: text }).data?.[key] ?? null

/** Ce qui distingue ce commerce : nom, logo et devise. */
export function BusinessTab() {
  const { dispatchToast } = useToastController(TOASTER_ID)
  const settings = useUiSettings()

  async function save(patch: Partial<UiSettings>): Promise<boolean> {
    const res = await updateSettings(patch)
    dispatchToast(
      <Toast>
        <ToastTitle>{res.ok ? t('settings.saved') : errorMessage(res.code, res.detail)}</ToastTitle>
      </Toast>,
      { intent: res.ok ? 'success' : 'error', timeout: res.ok ? 2500 : 6000 }
    )
    return res.ok
  }

  if (!settings) return null
  return (
    <SettingsGroup guide="settings.business">
      <SettingsCard
        icon={<Building24Regular />}
        title={t('business.name')}
        description={t('business.nameHint')}
        control={
          <SavedInput
            label={t('business.name')}
            value={settings.businessName}
            maxLength={60}
            parse={parse('businessName')}
            invalid={t('business.nameRule')}
            onSave={(businessName) => save({ businessName })}
          />
        }
      />
      <SettingsCard
        icon={<Image24Regular />}
        title={t('business.logo')}
        description={t('business.logoHint')}
        control={<LogoPicker />}
      />
      <SettingsCard
        icon={<Money24Regular />}
        title={t('business.currency')}
        description={t('business.currencyChange')}
        control={
          <SavedInput
            label={t('business.currency')}
            value={settings.currency}
            maxLength={8}
            parse={parse('currency')}
            invalid={t('business.currencyRule')}
            onSave={(currency) => save({ currency })}
          />
        }
      />
    </SettingsGroup>
  )
}
