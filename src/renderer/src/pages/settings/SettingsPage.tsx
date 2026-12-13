import { makeStyles } from '@fluentui/react-components'
import { PaintBrush24Regular, Person24Regular, Router24Regular } from '@fluentui/react-icons'
import { t } from '../../../../shared/i18n'
import { PageHeader } from '../../components/PageHeader'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import type { Navigate, SettingsSection } from '../../shell/routes'
import { AccountTab } from './AccountTab'
import { AppearanceTab } from './AppearanceTab'
import { RoutersTab } from './RoutersTab'

const useStyles = makeStyles({
  // Comme Paramètres : contenu aligné à gauche, limité à 1000 px.
  // L'en-tête de page porte déjà l'espace sous le titre.
  root: { maxWidth: '1000px' }
})

const SECTIONS = [
  { id: 'routers', Icon: Router24Regular },
  { id: 'appearance', Icon: PaintBrush24Regular },
  { id: 'account', Icon: Person24Regular }
] as const

/** Réglages à la manière de l'application Paramètres : accueil en cartes, puis sous-page avec fil d'Ariane. */
export function SettingsPage(props: { section: SettingsSection; onNavigate: Navigate }) {
  const styles = useStyles()
  const open = (section: SettingsSection) => props.onNavigate({ page: 'settings', section })

  if (props.section === 'home') {
    return (
      <div className={styles.root}>
        <PageHeader title={t('nav.settings')} />
        <SettingsGroup>
          {SECTIONS.map(({ id, Icon }) => (
            <SettingsCard
              key={id}
              icon={<Icon />}
              title={t(`settings.tabs.${id}`)}
              description={t(`settings.home.${id}`)}
              onClick={() => open(id)}
            />
          ))}
        </SettingsGroup>
      </div>
    )
  }

  return (
    <div className={styles.root}>
      <PageHeader
        title={t(`settings.tabs.${props.section}`)}
        parent={{ label: t('nav.settings'), onClick: () => open('home') }}
      />
      {props.section === 'routers' ? <RoutersTab /> : null}
      {props.section === 'appearance' ? <AppearanceTab /> : null}
      {props.section === 'account' ? <AccountTab /> : null}
    </div>
  )
}
