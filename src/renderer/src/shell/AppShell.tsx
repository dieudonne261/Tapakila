import { Button, makeStyles, Toast, ToastTitle, tokens, Tooltip, useToastController } from '@fluentui/react-components'
import {
  Headphones20Filled,
  Headphones20Regular,
  LockClosed20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular
} from '@fluentui/react-icons'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { ThemeMode } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { api } from '../api'
import { Guide } from '../guide/Guide'
import { useActivityPing } from '../hooks/useActivityPing'
import { useAlerts } from '../hooks/useAlerts'
import { useUpdate } from '../hooks/useUpdate'
import { useSystemDark } from '../hooks/useSystemDark'
import { updateSettings, useUiSettings } from '../hooks/useUiSettings'
import { ActivePage } from '../pages/active/ActivePage'
import { CashPage } from '../pages/cash/CashPage'
import { DashboardPage } from '../pages/DashboardPage'
import { NetworkPage } from '../pages/network/NetworkPage'
import { PppoePage } from '../pages/pppoe/PppoePage'
import { ProfilesPage } from '../pages/profiles/ProfilesPage'
import { SalesPage } from '../pages/sales/SalesPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { TicketsPage } from '../pages/tickets/TicketsPage'
import { TrafficPage } from '../pages/traffic/TrafficPage'
import { TOASTER_ID } from '../toaster'
import { Welcome } from '../welcome/Welcome'
import { win } from '../win11'
import { newAlerts } from './alerts'
import { NavMenu } from './NavMenu'
import { RouterPicker } from './RouterPicker'
import type { Navigate, Route } from './routes'
import { readFlag, shortcutAction } from './shell-logic'
import { TitleBar } from './TitleBar'

const NAV_KEY = 'mikrodede.navCollapsed'
/** Gardé hors du composant : un verrouillage ne fait pas annoncer deux fois la même alerte. */
const announcedAlerts = new Set<string>()
let announcedUpdate: string | null = null

// Fond de fenêtre uni portant la barre de titre et le menu ; les pages dans un grand panneau arrondi à droite.
const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    height: '100vh',
    gridTemplateRows: `${TITLE_BAR_HEIGHT}px minmax(0, 1fr)`,
    color: tokens.colorNeutralForeground1,
    backgroundColor: win.canvas
  },
  titleBar: { gridColumn: '1 / -1' },
  // Mêmes noms que sur les écrans de départ : le film se replie en menu, le panneau du formulaire devient celui des pages.
  nav: { minHeight: 0, viewTransitionName: 'start-stage' },
  // Zone de travail : grand panneau arrondi sur toute la largeur restante.
  content: {
    minWidth: 0,
    minHeight: 0,
    overflow: 'auto',
    margin: `0 ${win.gutter} ${win.gutter} 0`,
    backgroundColor: win.panel,
    border: `1px solid ${win.border}`,
    borderRadius: win.radiusPanel,
    viewTransitionName: 'start-panel'
  },
  // Changement de page : la nouvelle page grossit légèrement en apparaissant (98,5 % → 100 %, 320 ms). Un léger
  // zoom plutôt qu'un glissement vers le bas : la page ne dépasse jamais du panneau, aucune barre de défilement
  // n'apparaît pendant l'animation.
  page: {
    height: '100%',
    transformOrigin: 'top center',
    animationName: { from: { opacity: 0, transform: 'scale(0.985)' }, to: { opacity: 1, transform: 'none' } },
    animationDuration: '320ms',
    animationTimingFunction: tokens.curveDecelerateMax,
    animationFillMode: 'both'
  }
})

function renderPage(route: Route, navigate: Navigate): ReactNode {
  if (route.page === 'dashboard') return <DashboardPage onNavigate={navigate} />
  if (route.page === 'settings') return <SettingsPage section={route.section ?? 'home'} onNavigate={navigate} />
  if (route.page === 'active') return <ActivePage onNavigate={navigate} />
  if (route.page === 'sales') return <SalesPage onNavigate={navigate} />
  if (route.page === 'cash') return <CashPage />
  if (route.page === 'network') return <NetworkPage onNavigate={navigate} />
  if (route.page === 'pppoe') return <PppoePage onNavigate={navigate} />
  if (route.page === 'traffic') return <TrafficPage onNavigate={navigate} />
  if (route.page === 'profiles') return <ProfilesPage onNavigate={navigate} />
  return <TicketsPage route={route} onNavigate={navigate} />
}

export function AppShell(props: { route: Route; onNavigate: Navigate }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const settings = useUiSettings()
  const [navCollapsed, setNavCollapsed] = useState(() => readFlag(localStorage.getItem(NAV_KEY), false))
  // `leaving` : le guide s'efface, l'application répond déjà.
  const [guide, setGuide] = useState<'off' | 'on' | 'leaving'>('off')
  const guiding = guide === 'on'
  const stopGuide = useCallback(() => setGuide((g) => (g === 'on' ? 'leaving' : g)), [])
  const guideGone = useCallback(() => setGuide((g) => (g === 'leaving' ? 'off' : g)), [])
  useActivityPing()

  useEffect(() => localStorage.setItem(NAV_KEY, String(navCollapsed)), [navCollapsed])

  const alerts = useAlerts()
  useEffect(() => {
    for (const alert of newAlerts(alerts, announcedAlerts)) {
      dispatchToast(
        <Toast>
          <ToastTitle>{alert.text}</ToastTitle>
        </Toast>,
        { intent: 'warning', timeout: 10_000 }
      )
    }
  }, [alerts, dispatchToast])

  const update = useUpdate()
  const ready = update?.status === 'ready' ? update.version : null
  useEffect(() => {
    if (ready === null || ready === announcedUpdate) return
    announcedUpdate = ready
    dispatchToast(
      <Toast>
        <ToastTitle>{t('update.toast', { version: ready })}</ToastTitle>
      </Toast>,
      { intent: 'info', timeout: 10_000 }
    )
  }, [ready, dispatchToast])

  const { onNavigate } = props
  const toggleNav = () => setNavCollapsed((c) => !c)
  const lock = () => void api.auth.lock()

  // Raccourcis globaux (Ctrl+B, Ctrl+L, Ctrl+G, Ctrl+P, Ctrl+,).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutAction(e)
      if (!action) return
      e.preventDefault()
      // Un dialogue ouvert garde la main : sa saisie ne doit pas être perdue.
      const opensDialog = action === 'generate' || action === 'print'
      if (opensDialog && document.querySelector('[role=dialog], [role=alertdialog]')) return
      if (action === 'toggleNav') setNavCollapsed((c) => !c)
      else if (action === 'lock') void api.auth.lock()
      else if (opensDialog) onNavigate({ page: 'tickets', open: action })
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
  const systemDark = useSystemDark()
  const dark = theme === 'dark' || (theme === 'system' && systemDark)
  const navigatePage = (page: Route['page']) => onNavigate({ page, section: page === 'settings' ? 'home' : undefined })

  return (
    <div className={styles.root}>
      <TitleBar
        className={styles.titleBar}
        middle={<RouterPicker onAddRouter={() => onNavigate({ page: 'settings', section: 'routers' })} />}
        end={
          <>
            <Tooltip content={t(guiding ? 'guide.close' : 'guide.open')} relationship="label">
              <Button
                className="no-drag"
                appearance="subtle"
                icon={guiding ? <Headphones20Filled /> : <Headphones20Regular />}
                aria-pressed={guiding}
                data-guide="window.guide"
                data-guide-pass
                onClick={guiding ? stopGuide : () => setGuide('on')}
              />
            </Tooltip>
            <Tooltip content={t(dark ? 'shell.toLight' : 'shell.toDark')} relationship="label">
              <Button
                className="no-drag"
                data-guide="window.theme"
                appearance="subtle"
                icon={dark ? <WeatherSunny20Regular /> : <WeatherMoon20Regular />}
                onClick={() => void setTheme(dark ? 'light' : 'dark')}
              />
            </Tooltip>
            <Tooltip content={`${t('shell.lock')} (Ctrl+L)`} relationship="label">
              <Button
                className="no-drag"
                data-guide="window.lock"
                appearance="subtle"
                icon={<LockClosed20Regular />}
                onClick={lock}
              />
            </Tooltip>
          </>
        }
      />
      <div className={styles.nav}>
        <NavMenu page={props.route.page} collapsed={navCollapsed} onNavigate={navigatePage} onToggle={toggleNav} />
      </div>
      <main className={styles.content} data-guide={`${props.route.page}.page`}>
        <div key={`${props.route.page}/${props.route.section ?? ''}`} className={styles.page}>
          {renderPage(props.route, onNavigate)}
        </div>
      </main>
      <Welcome onNavigate={onNavigate} />
      {guide === 'off' ? null : (
        <Guide
          route={props.route}
          leaving={guide === 'leaving'}
          onNavigate={onNavigate}
          onClose={stopGuide}
          onGone={guideGone}
        />
      )}
    </div>
  )
}
