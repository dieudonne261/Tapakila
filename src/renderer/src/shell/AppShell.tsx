import { Hamburger, makeStyles, Text, tokens } from '@fluentui/react-components'
import { useState, type ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { DashboardPage } from '../pages/DashboardPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { COMING_IN_LOT, NavMenu, type PageId } from './NavMenu'

const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateRows: '40px 1fr',
    gridTemplateColumns: 'max-content 1fr',
    height: '100vh',
    color: tokens.colorNeutralForeground1
  },
  titleBar: {
    gridColumn: '1 / -1',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingLeft: tokens.spacingHorizontalXS,
    height: '40px',
    // Ne pas passer sous les boutons natifs réduire / agrandir / fermer.
    width: 'env(titlebar-area-width, 100%)',
    boxSizing: 'border-box'
  },
  appName: { fontWeight: tokens.fontWeightSemibold },
  nav: { minHeight: 0, overflowY: 'auto', overflowX: 'hidden' },
  content: {
    minWidth: 0,
    minHeight: 0,
    overflow: 'auto',
    background: tokens.colorNeutralBackground1,
    borderTopLeftRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow2,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXXL}`
  }
})

function renderPage(page: PageId): ReactNode {
  if (page === 'dashboard') return <DashboardPage />
  const lot = COMING_IN_LOT[page]
  if (lot !== undefined) return <PlaceholderPage titleKey={`nav.${page}`} lot={lot} />
  return <SettingsPage />
}

export function AppShell(props: { page: PageId; onNavigate: (page: PageId) => void }) {
  const styles = useStyles()
  const [navOpen, setNavOpen] = useState(true)
  return (
    <div className={styles.root}>
      <header className={`${styles.titleBar} drag`}>
        <Hamburger
          className="no-drag"
          aria-label={t('shell.menu')}
          aria-expanded={navOpen}
          onClick={() => setNavOpen((open) => !open)}
        />
        <Text className={styles.appName}>{t('app.name')}</Text>
      </header>
      <div className={styles.nav}>
        <NavMenu page={props.page} open={navOpen} onNavigate={props.onNavigate} />
      </div>
      <main className={styles.content}>{renderPage(props.page)}</main>
    </div>
  )
}
