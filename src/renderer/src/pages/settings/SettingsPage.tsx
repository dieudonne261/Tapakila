import { Button } from '@fluentui/react-components'
import {
  Building24Regular,
  DeleteDismiss24Regular,
  DocumentText24Regular,
  PaintBrush24Regular,
  Person24Regular,
  Print24Regular,
  Router24Regular
} from '@fluentui/react-icons'
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Page } from '../../components/Page'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import type { Navigate, SettingsSection } from '../../shell/routes'
import { AccountTab } from './AccountTab'
import { AppearanceTab } from './AppearanceTab'
import { BusinessTab } from './BusinessTab'
import { ResetDialog } from './ResetDialog'
import { RoutersTab } from './RoutersTab'
import { TicketsTab } from './TicketsTab'
import { UpdateCard } from './UpdateCard'

const SECTIONS = [
  { id: 'business', Icon: Building24Regular },
  { id: 'routers', Icon: Router24Regular },
  { id: 'tickets', Icon: Print24Regular },
  { id: 'appearance', Icon: PaintBrush24Regular },
  { id: 'account', Icon: Person24Regular }
] as const

/** Réglages : accueil en cartes, puis sous-page avec fil d'Ariane dans la barre d'outils. Pleine largeur. */
export function SettingsPage(props: { section: SettingsSection; onNavigate: Navigate }) {
  const [resetting, setResetting] = useState(false)
  const open = (section: SettingsSection) => props.onNavigate({ page: 'settings', section })

  if (props.section === 'home') {
    return (
      <Page title={t('nav.settings')}>
        <SettingsGroup>
          {SECTIONS.map(({ id, Icon }) => (
            <SettingsCard
              key={id}
              guide={`settings.${id}`}
              icon={<Icon />}
              title={t(`settings.tabs.${id}`)}
              description={t(`settings.home.${id}`)}
              onClick={() => open(id)}
            />
          ))}
          <UpdateCard />
          <SettingsCard icon={<DocumentText24Regular />} title={t('settings.terms')} description={t('settings.termsText')} />
          <SettingsCard
            icon={<DeleteDismiss24Regular />}
            title={t('reset.card')}
            description={t('reset.cardText')}
            control={<Button onClick={() => setResetting(true)}>{t('reset.open')}</Button>}
          />
        </SettingsGroup>
        {resetting ? <ResetDialog onClose={() => setResetting(false)} /> : null}
      </Page>
    )
  }

  return (
    <Page
      title={t(`settings.tabs.${props.section}`)}
      parent={{ label: t('nav.settings'), onClick: () => open('home') }}
    >
      {props.section === 'business' ? <BusinessTab /> : null}
      {props.section === 'routers' ? <RoutersTab /> : null}
      {props.section === 'tickets' ? <TicketsTab /> : null}
      {props.section === 'appearance' ? <AppearanceTab /> : null}
      {props.section === 'account' ? <AccountTab /> : null}
    </Page>
  )
}
