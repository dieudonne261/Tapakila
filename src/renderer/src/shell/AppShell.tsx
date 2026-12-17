import { Button, makeStyles, Toast, ToastTitle, tokens, Tooltip, useToastController } from '@fluentui/react-components'
import {
  LockClosed20Regular,
  PanelBottomContract20Regular,
  PanelBottomExpand20Regular,
  PanelLeftContract20Regular,
  PanelLeftExpand20Regular
} from '@fluentui/react-icons'
import { useEffect, useState, type ReactNode } from 'react'
import type { ThemeMode } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { api } from '../api'
import { useActivityPing } from '../hooks/useActivityPing'
import { updateSettings, useUiSettings } from '../hooks/useUiSettings'
import { DashboardPage } from '../pages/DashboardPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { TOASTER_ID } from '../toaster'
import { win } from '../win11'
import { AboutDialog } from './AboutDialog'
import { MenuBar } from './MenuBar'
import { COMING_IN_LOT, NavMenu } from './NavMenu'
import { RouterPicker } from './RouterPicker'
import type { Navigate, Route } from './routes'
import { readFlag, shortcutAction } from './shell-logic'
import { STATUS_BAR_HEIGHT, StatusBar } from './StatusBar'
import { TitleBar } from './TitleBar'

const NAV_KEY = 'mikrodede.navCollapsed'
const STATUS_KEY = 'mikrodede.statusBar'

// Fond de fenêtre uni ; le menu latéral flotte dessus, arrondi, et les pages posent leurs cartes à côté.
const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    height: '100vh',
    color: tokens.colorNeutralForeground1,
    backgroundColor: win.canvas
  },
  titleBar: { gridColumn: '1 / -1' },
  nav: { minHeight: 0, padding: `0 0 ${win.gutter} ${win.gutter}` },
  // Zone de travail : sur le fond de la fenêtre, sur toute la largeur restante.
  content: { minWidth: 0, minHeight: 0, overflow: 'auto' },
  statusBar: { gridColumn: '1 / -1' }
})

function renderPage(route: Route, navigate: Navigate): ReactNode {
  if (route.page === 'dashboard') return <DashboardPage onNavigate={navigate} />
  if (route.page === 'settings') return <SettingsPage section={route.section ?? 'home'} onNavigate={navigate} />
  const lot = COMING_IN_LOT[route.page]
  return <PlaceholderPage titleKey={`nav.${route.page}`} lot={lot ?? 0} />
}

export function AppShell(props: { route: Route; onNavigate: Navigate }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const settings = useUiSettings()
  const [navCollapsed, setNavCollapsed] = useState(() => readFlag(localStorage.getItem(NAV_KEY), false))
  const [statusBar, setStatusBar] = useState(() => readFlag(localStorage.getItem(STATUS_KEY), true))
  const [aboutOpen, setAboutOpen] = useState(false)
  const [version, setVersion] = useState('')
  useActivityPing()

  useEffect(() => localStorage.setItem(NAV_KEY, String(navCollapsed)), [navCollapsed])
  useEffect(() => localStorage.setItem(STATUS_KEY, String(statusBar)), [statusBar])
  useEffect(() => {
    void api.app.info().then((res) => res.ok && setVersion(res.value.version))
  }, [])

  const { onNavigate } = props
  const toggleNav = () => setNavCollapsed((c) => !c)
  const lock = () => void api.auth.lock()

  // Raccourcis globaux (Ctrl+B, Ctrl+L, Ctrl+,).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutAction(e)
      if (!action) return
      e.preventDefault()
      if (action === 'toggleNav') setNavCollapsed((c) => !c)
      else if (action === 'lock') void api.auth.lock()
      else onNavigate({ page: 'settings', section: 'home' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNavigate])

  async function setTheme(theme: ThemeMode): Promise<void> {
    if (theme === settings?.theme) return
    const res = await updateSettings({ theme })
    if (!res.ok) {
      dispatchToast(
        <Toast>
          <ToastTitle>{errorMessage(res.code, res.detail)}</ToastTitle>
        </Toast>,
        { intent: 'error', timeout: 4000 }
      )
    }
  }

  const theme = settings?.theme ?? 'system'
  const navigatePage = (page: Route['page']) => onNavigate({ page, section: page === 'settings' ? 'home' : undefined })

  return (
    <div
      className={styles.root}
      style={{
        gridTemplateRows: `${TITLE_BAR_HEIGHT}px minmax(0, 1fr)${statusBar ? ` ${STATUS_BAR_HEIGHT}px` : ''}`
      }}
    >
      <TitleBar
        className={styles.titleBar}
        menus={
          <MenuBar
            navCollapsed={navCollapsed}
            statusBarVisible={statusBar}
            theme={theme}
            onToggleNav={toggleNav}
            onToggleStatusBar={() => setStatusBar((v) => !v)}
            onTheme={(mode) => void setTheme(mode)}
            onNavigate={navigatePage}
            onLock={lock}
            onQuit={() => void api.app.quit()}
            onAbout={() => setAboutOpen(true)}
          />
        }
        middle={<RouterPicker onAddRouter={() => onNavigate({ page: 'settings', section: 'routers' })} />}
        end={
          <>
            <Tooltip
              content={`${t(navCollapsed ? 'shell.openMenu' : 'shell.closeMenu')} (Ctrl+B)`}
              relationship="label"
            >
              <Button
                className="no-drag"
                appearance="subtle"
                aria-pressed={!navCollapsed}
                icon={navCollapsed ? <PanelLeftExpand20Regular /> : <PanelLeftContract20Regular />}
                onClick={toggleNav}
              />
            </Tooltip>
            <Tooltip content={t(statusBar ? 'shell.hideStatusBar' : 'shell.showStatusBar')} relationship="label">
              <Button
                className="no-drag"
                appearance="subtle"
                aria-pressed={statusBar}
                icon={statusBar ? <PanelBottomContract20Regular /> : <PanelBottomExpand20Regular />}
                onClick={() => setStatusBar((v) => !v)}
              />
            </Tooltip>
            <Tooltip content={`${t('shell.lock')} (Ctrl+L)`} relationship="label">
              <Button className="no-drag" appearance="subtle" icon={<LockClosed20Regular />} onClick={lock} />
            </Tooltip>
          </>
        }
      />
      <div className={styles.nav}>
        <NavMenu page={props.route.page} collapsed={navCollapsed} onNavigate={navigatePage} />
      </div>
      <main className={styles.content}>{renderPage(props.route, onNavigate)}</main>
      {statusBar ? (
        <div className={styles.statusBar}>
          <StatusBar theme={theme} onTheme={(mode) => void setTheme(mode)} onNavigate={onNavigate} version={version} />
        </div>
      ) : null}
      <AboutDialog open={aboutOpen} version={version} onClose={() => setAboutOpen(false)} />
    </div>
  )
}
