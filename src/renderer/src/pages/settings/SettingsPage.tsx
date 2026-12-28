import {
  Building24Regular,
  Database24Regular,
  DocumentText24Regular,
  PaintBrush24Regular,
  Person24Regular,
  Print24Regular,
  Router24Regular
} from '@fluentui/react-icons'
import { t } from '../../../../shared/i18n'
import { Page } from '../../components/Page'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { SiteLink } from '../../components/SiteLink'
import type { Navigate, SettingsSection } from '../../shell/routes'
import { AccountTab } from './AccountTab'
import { AppearanceTab } from './AppearanceTab'
import { BusinessTab } from './BusinessTab'
import { DataTab } from './DataTab'
import { RoutersTab } from './RoutersTab'
import { TicketsTab } from './TicketsTab'
import { UpdateCard } from './UpdateCard'

const SECTIONS = [
  { id: 'business', Icon: Building24Regular },
  { id: 'routers', Icon: Router24Regular },
  { id: 'tickets', Icon: Print24Regular },
  { id: 'appearance', Icon: PaintBrush24Regular },
  { id: 'account', Icon: Person24Regular },
  { id: 'data', Icon: Database24Regular }
] as const

/** Réglages : accueil en cartes, puis sous-page avec fil d'Ariane dans la barre d'outils. Pleine largeur. */
export function SettingsPage(props: { section: SettingsSection; onNavigate: Navigate }) {
  const open = (section: SettingsSection) => props.onNavigate({ page: 'settings', section })

  if (props.section === 'home') {
    return (
      <Page title={t('nav.settings')}>
        <SettingsGroup>
          {SECTIONS.map(({ id, Icon }) => (
            <SettingsCard
              key={id}
              // La visite n'a pas de voix pour les données : elle n'y mène pas.
              guide={id === 'data' ? undefined : `settings.${id}`}
              icon={<Icon />}
              title={t(`settings.tabs.${id}`)}
              description={t(`settings.home.${id}`)}
              onClick={() => open(id)}
            />
          ))}
          <UpdateCard />
          <SettingsCard
            icon={<DocumentText24Regular />}
            title={t('settings.terms')}
            description={t('settings.termsText')}
            control={<SiteLink />}
          />
        </SettingsGroup>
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
      {props.section === 'data' ? <DataTab /> : null}
    </Page>
  )
}
