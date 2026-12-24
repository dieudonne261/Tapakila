import { Body1, makeStyles, Toast, ToastTitle, tokens, useToastController } from '@fluentui/react-components'
import { Building24Regular, Globe24Regular, Phone24Regular, Wifi124Regular } from '@fluentui/react-icons'
import type { RouterTicketInfo, RouterView, UiSettings } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import type { Result } from '../../../../shared/result'
import { RouterTicketInfoSchema, SettingsPatchSchema } from '../../../../shared/schemas'
import { api } from '../../api'
import { SavedInput } from '../../components/SavedInput'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { useRouters } from '../../hooks/useRouters'
import { updateSettings, useUiSettings } from '../../hooks/useUiSettings'
import { TOASTER_ID } from '../../toaster'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXXL }
})

const parseSetting =
  (key: 'businessName' | 'ticketContact') =>
  (text: string): string | null =>
    SettingsPatchSchema.safeParse({ [key]: text }).data?.[key] ?? null

const parseInfo =
  (key: 'wifiName' | 'loginAddress') =>
  (text: string): string | null =>
    RouterTicketInfoSchema.safeParse({ id: 1, wifiName: '', loginAddress: '', [key]: text }).data?.[key] ?? null

/** Ce que les tickets imprimés disent au client. */
export function TicketsTab() {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const settings = useUiSettings()
  const { routers, reload } = useRouters()

  function report(res: Result<unknown>): boolean {
    dispatchToast(
      <Toast>
        <ToastTitle>{res.ok ? t('settings.saved') : errorMessage(res.code, res.detail)}</ToastTitle>
      </Toast>,
      { intent: res.ok ? 'success' : 'error', timeout: res.ok ? 2500 : 6000 }
    )
    return res.ok
  }

  const saveSetting = async (patch: Partial<UiSettings>): Promise<boolean> => report(await updateSettings(patch))

  async function saveInfo(router: RouterView, patch: Partial<RouterTicketInfo>): Promise<boolean> {
    const { id, wifiName, loginAddress } = router
    const res = await api.routers.setTicketInfo({ id, wifiName, loginAddress, ...patch })
    // Recharger avant de rendre la main : le champ montre alors la valeur enregistrée.
    if (res.ok) await reload()
    return report(res)
  }

  if (!settings) return null
  return (
    <div className={styles.root}>
      <SettingsGroup title={t('settings.tickets.common')}>
        <SettingsCard
          icon={<Building24Regular />}
          title={t('settings.tickets.businessName')}
          description={t('settings.tickets.businessNameHint')}
          control={
            <SavedInput
              label={t('settings.tickets.businessName')}
              value={settings.businessName}
              maxLength={60}
              parse={parseSetting('businessName')}
              invalid={t('settings.appearance.businessNameInvalid')}
              onSave={(businessName) => saveSetting({ businessName })}
            />
          }
        />
        <SettingsCard
          icon={<Phone24Regular />}
          title={t('settings.tickets.contact')}
          description={t('settings.tickets.contactHint')}
          control={
            <SavedInput
              label={t('settings.tickets.contact')}
              value={settings.ticketContact}
              maxLength={45}
              parse={parseSetting('ticketContact')}
              invalid={t('settings.tickets.contactInvalid')}
              onSave={(ticketContact) => saveSetting({ ticketContact })}
            />
          }
        />
      </SettingsGroup>
      {routers.length === 0 ? <Body1>{t('settings.tickets.noRouter')}</Body1> : null}
      {routers.map((router) => (
        <SettingsGroup key={router.id} title={t('settings.tickets.router', { name: router.name })}>
          <SettingsCard
            icon={<Wifi124Regular />}
            title={t('settings.tickets.wifiName')}
            description={t('settings.tickets.wifiNameHint')}
            control={
              <SavedInput
                label={`${t('settings.tickets.wifiName')} (${router.name})`}
                value={router.wifiName}
                maxLength={32}
                parse={parseInfo('wifiName')}
                invalid={t('settings.tickets.wifiNameInvalid')}
                onSave={(wifiName) => saveInfo(router, { wifiName })}
              />
            }
          />
          <SettingsCard
            icon={<Globe24Regular />}
            title={t('settings.tickets.loginAddress')}
            description={t('settings.tickets.loginAddressHint')}
            control={
              <SavedInput
                label={`${t('settings.tickets.loginAddress')} (${router.name})`}
                value={router.loginAddress}
                maxLength={48}
                parse={parseInfo('loginAddress')}
                invalid={t('settings.tickets.loginAddressInvalid')}
                onSave={(loginAddress) => saveInfo(router, { loginAddress })}
              />
            }
          />
        </SettingsGroup>
      ))}
    </div>
  )
}
