import { Button, Hamburger, makeStyles, tokens, Tooltip } from '@fluentui/react-components'
import { LockClosed20Regular } from '@fluentui/react-icons'
import { useState, type ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { api } from '../api'
import { useActivityPing } from '../hooks/useActivityPing'
import { DashboardPage } from '../pages/DashboardPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { win } from '../win11'
import { COMING_IN_LOT, NavMenu } from './NavMenu'
import { RouterPicker } from './RouterPicker'
import type { Navigate, Route } from './routes'
import { TitleBar } from './TitleBar'

const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateRows: `${TITLE_BAR_HEIGHT}px minmax(0, 1fr)`,
    gridTemplateColumns: 'max-content minmax(0, 1fr)',
    height: '100vh',
    color: tokens.colorNeutralForeground1
  },
  titleBar: { gridColumn: '1 / -1' },
  nav: {
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    display: 'flex'
  },
  // Couche de contenu du NavigationView de WinUI : légèrement claire sur Mica, coin arrondi, contour fin.
  content: {
    minWidth: 0,
    minHeight: 0,
    overflow: 'auto',
    backgroundColor: win.layer,
    borderTop: `1px solid ${win.layerStroke}`,
    borderLeft: `1px solid ${win.layerStroke}`,
    borderTopLeftRadius: win.radiusOverlay,
    padding: `${tokens.spacingVerticalXXL} 40px 40px`
  }
})

function renderPage(route: Route, navigate: Navigate): ReactNode {
  if (route.page === 'dashboard') return <DashboardPage onNavigate={navigate} />
  if (route.page === 'settings') return <SettingsPage section={route.section ?? 'home'} onNavigate={navigate} />
  const lot = COMING_IN_LOT[route.page]
  return <PlaceholderPage titleKey={`nav.${route.page}`} lot={lot ?? 0} />
}

export function AppShell(props: { route: Route; onNavigate: Navigate }) {
  const styles = useStyles()
  const [navOpen, setNavOpen] = useState(true)
  useActivityPing()
  return (
    <div className={styles.root}>
      <TitleBar
        className={styles.titleBar}
        start={
          <Tooltip content={t(navOpen ? 'shell.closeMenu' : 'shell.openMenu')} relationship="label">
            <Hamburger className="no-drag" aria-expanded={navOpen} onClick={() => setNavOpen((open) => !open)} />
          </Tooltip>
        }
        middle={<RouterPicker onAddRouter={() => props.onNavigate({ page: 'settings', section: 'routers' })} />}
        end={
          <Tooltip content={t('shell.lock')} relationship="label">
            <Button
              className="no-drag"
              appearance="subtle"
              icon={<LockClosed20Regular />}
              onClick={() => void api.auth.lock()}
            />
          </Tooltip>
        }
      />
      <div className={styles.nav}>
        <NavMenu
          page={props.route.page}
          open={navOpen}
          onNavigate={(page) =>
            props.onNavigate({
              page,
              section: page === 'settings' ? 'home' : undefined
            })
          }
        />
      </div>
      <main className={styles.content}>{renderPage(props.route, props.onNavigate)}</main>
    </div>
  )
}
