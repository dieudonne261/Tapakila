import { Button, Hamburger, makeStyles, tokens, Tooltip } from '@fluentui/react-components'
import { LockClosed20Regular } from '@fluentui/react-icons'
import { useState, type ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { api } from '../api'
import { useActivityPing } from '../hooks/useActivityPing'
import { DashboardPage } from '../pages/DashboardPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { COMING_IN_LOT, NavMenu, type PageId } from './NavMenu'
import { RouterPicker } from './RouterPicker'
import { TitleBar } from './TitleBar'

const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateRows: '40px 1fr',
    gridTemplateColumns: 'max-content 1fr',
    height: '100vh',
    color: tokens.colorNeutralForeground1
  },
  titleBar: { gridColumn: '1 / -1' },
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

function renderPage(page: PageId, onNavigate: (page: PageId) => void): ReactNode {
  if (page === 'dashboard') return <DashboardPage onAddRouter={() => onNavigate('settings')} />
  const lot = COMING_IN_LOT[page]
  if (lot !== undefined) return <PlaceholderPage titleKey={`nav.${page}`} lot={lot} />
  return <SettingsPage />
}

export function AppShell(props: { page: PageId; onNavigate: (page: PageId) => void }) {
  const styles = useStyles()
  const [navOpen, setNavOpen] = useState(true)
  useActivityPing()
  return (
    <div className={styles.root}>
      <TitleBar
        className={styles.titleBar}
        start={
          <Hamburger
            className="no-drag"
            aria-label={t('shell.menu')}
            aria-expanded={navOpen}
            onClick={() => setNavOpen((open) => !open)}
          />
        }
        middle={<RouterPicker onAddRouter={() => props.onNavigate('settings')} />}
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
        <NavMenu page={props.page} open={navOpen} onNavigate={props.onNavigate} />
      </div>
      <main className={styles.content}>{renderPage(props.page, props.onNavigate)}</main>
    </div>
  )
}
