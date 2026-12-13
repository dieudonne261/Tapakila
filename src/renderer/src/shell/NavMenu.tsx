import { Body1, Body1Strong, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components'
import {
  ChartMultiple20Regular,
  DataTrending20Regular,
  Home20Regular,
  Money20Regular,
  PeopleCommunity20Regular,
  PlugConnected20Regular,
  Router20Regular,
  Settings20Regular,
  Tag20Regular,
  TicketDiagonal20Regular,
  type FluentIcon
} from '@fluentui/react-icons'
import type { ReactElement } from 'react'
import { t } from '../../../shared/i18n'
import { BrandMark } from '../components/BrandMark'
import { useIdentity } from '../hooks/useIdentity'
import { win } from '../win11'

export type PageId =
  'dashboard' | 'tickets' | 'profiles' | 'active' | 'sales' | 'cash' | 'traffic' | 'network' | 'pppoe' | 'settings'

/** Pages du menu, dans l'ordre ; Réglages est à part, en bas. */
export const PAGES: { id: Exclude<PageId, 'settings'>; Icon: FluentIcon }[] = [
  { id: 'dashboard', Icon: Home20Regular },
  { id: 'tickets', Icon: TicketDiagonal20Regular },
  { id: 'profiles', Icon: Tag20Regular },
  { id: 'active', Icon: PeopleCommunity20Regular },
  { id: 'sales', Icon: ChartMultiple20Regular },
  { id: 'cash', Icon: Money20Regular },
  { id: 'traffic', Icon: DataTrending20Regular },
  { id: 'network', Icon: Router20Regular },
  { id: 'pppoe', Icon: PlugConnected20Regular }
]
export const SETTINGS_ICON = Settings20Regular

/** Modules livrés par un lot ultérieur. */
export const COMING_IN_LOT: Partial<Record<PageId, number>> = {
  tickets: 2,
  profiles: 2,
  active: 3,
  traffic: 3,
  sales: 4,
  cash: 4,
  network: 5,
  pppoe: 5
}

// Comme la barre d'activité de VS Code : icônes seules une fois replié, trait de sélection à gauche.
const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
    backgroundColor: win.chrome,
    borderRight: `1px solid ${win.border}`,
    overflowX: 'hidden',
    overflowY: 'auto'
  },
  expanded: { width: '240px' },
  collapsed: { width: '48px' },
  identity: {
    display: 'grid',
    gridTemplateColumns: '36px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalM} 6px`,
    borderBottom: `1px solid ${win.border}`
  },
  identityCollapsed: { gridTemplateColumns: '36px' },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: '36px',
    height: '36px',
    borderRadius: win.radiusControl,
    backgroundColor: win.subtle,
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` }
  },
  names: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  secondary: { color: win.textSecondary },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: `${tokens.spacingVerticalXS} 0`,
    display: 'flex',
    flexDirection: 'column',
    gap: '2px'
  },
  grow: { flexGrow: 1 },
  footer: { borderTop: `1px solid ${win.border}` },
  item: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    boxSizing: 'border-box',
    height: '40px',
    margin: '0 4px',
    width: 'calc(100% - 8px)',
    padding: `0 ${tokens.spacingHorizontalM}`,
    border: 'none',
    borderRadius: win.radiusControl,
    backgroundColor: 'transparent',
    color: win.textSecondary,
    fontFamily: 'inherit',
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    textAlign: 'left',
    cursor: 'pointer',
    ':hover': { backgroundColor: win.itemHover, color: tokens.colorNeutralForeground1 },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' }
  },
  itemCollapsed: { justifyContent: 'center', padding: 0 },
  selected: {
    backgroundColor: win.itemSelected,
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    ':hover': { backgroundColor: win.itemSelected }
  },
  indicator: {
    position: 'absolute',
    left: 0,
    top: '10px',
    bottom: '10px',
    width: '3px',
    borderRadius: '2px',
    backgroundColor: win.indicator
  },
  icon: { display: 'flex', fontSize: '20px', flexShrink: 0 }
})

export function NavMenu(props: { page: PageId; collapsed: boolean; onNavigate: (page: PageId) => void }) {
  const styles = useStyles()
  const { businessName, managerName } = useIdentity()
  const name = businessName || t('app.name')
  const manager = managerName ? t('auth.manager', { name: managerName }) : ''

  const item = (id: PageId, Icon: FluentIcon): ReactElement => {
    const selected = id === props.page
    const label = t(`nav.${id}`)
    const button = (
      <button
        type="button"
        className={mergeClasses(styles.item, props.collapsed && styles.itemCollapsed, selected && styles.selected)}
        aria-current={selected ? 'page' : undefined}
        onClick={() => props.onNavigate(id)}
      >
        {selected ? <span className={styles.indicator} aria-hidden /> : null}
        <span className={styles.icon} aria-hidden>
          <Icon />
        </span>
        {props.collapsed ? null : <span className={styles.ellipsis}>{label}</span>}
      </button>
    )
    return (
      <li key={id}>
        {props.collapsed ? (
          // Replié : l'info-bulle porte le nom de la page (et le donne au Narrateur).
          <Tooltip content={label} relationship="label" positioning="after">
            {button}
          </Tooltip>
        ) : (
          button
        )}
      </li>
    )
  }

  return (
    <nav
      aria-label={t('shell.navigation')}
      className={mergeClasses(styles.root, props.collapsed ? styles.collapsed : styles.expanded)}
    >
      <div className={mergeClasses(styles.identity, props.collapsed && styles.identityCollapsed)}>
        {props.collapsed ? (
          <Tooltip content={manager ? `${name}, ${manager}` : name} relationship="label" positioning="after">
            <span tabIndex={0} className={styles.tile}>
              <BrandMark height={14} />
            </span>
          </Tooltip>
        ) : (
          <>
            <span className={styles.tile} aria-hidden>
              <BrandMark height={14} />
            </span>
            <span className={styles.names}>
              <Body1Strong className={styles.ellipsis}>{name}</Body1Strong>
              {manager ? <Body1 className={mergeClasses(styles.ellipsis, styles.secondary)}>{manager}</Body1> : null}
            </span>
          </>
        )}
      </div>
      <ul className={mergeClasses(styles.list, styles.grow)}>{PAGES.map(({ id, Icon }) => item(id, Icon))}</ul>
      <ul className={mergeClasses(styles.list, styles.footer)}>{item('settings', SETTINGS_ICON)}</ul>
    </nav>
  )
}
