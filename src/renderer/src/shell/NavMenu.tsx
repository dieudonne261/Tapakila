import { Avatar, Body1, Body1Strong, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components'
import {
  ChartMultiple20Regular,
  DataTrending20Regular,
  Home20Regular,
  Navigation20Regular,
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
import { useIdentity } from '../hooks/useIdentity'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { win } from '../win11'
import { availabilityPercent, routerSummary } from './shell-logic'

export type PageId =
  'dashboard' | 'tickets' | 'profiles' | 'active' | 'sales' | 'cash' | 'traffic' | 'network' | 'pppoe' | 'settings'

type MenuPage = { id: Exclude<PageId, 'settings'>; Icon: FluentIcon }

/** Groupes du menu latéral, dans l'ordre ; Réglages est à part, en bas. */
export const NAV_GROUPS: { key: 'activity' | 'management' | 'setup'; pages: MenuPage[] }[] = [
  {
    key: 'activity',
    pages: [
      { id: 'dashboard', Icon: Home20Regular },
      { id: 'active', Icon: PeopleCommunity20Regular },
      { id: 'traffic', Icon: DataTrending20Regular }
    ]
  },
  {
    key: 'management',
    pages: [
      { id: 'tickets', Icon: TicketDiagonal20Regular },
      { id: 'profiles', Icon: Tag20Regular },
      { id: 'sales', Icon: ChartMultiple20Regular },
      { id: 'cash', Icon: Money20Regular }
    ]
  },
  {
    key: 'setup',
    pages: [
      { id: 'network', Icon: Router20Regular },
      { id: 'pppoe', Icon: PlugConnected20Regular }
    ]
  }
]

/** Pages du menu, dans l'ordre d'affichage (menu Aller). */
export const PAGES: MenuPage[] = NAV_GROUPS.flatMap((g) => g.pages)
export const SETTINGS_ICON = Settings20Regular

// Menu posé sur le fond de la fenêtre, sans cadre : titres de groupe, trait à gauche de la page ouverte.
const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    boxSizing: 'border-box',
    padding: `0 ${win.gutter} ${win.gutter}`,
    overflowX: 'hidden',
    overflowY: 'auto',
    // `scrollbarWidth` écarte les styles de global.css : sans couleur, la barre serait blanche en thème sombre.
    scrollbarWidth: 'thin',
    scrollbarColor: 'var(--win-scrollbar) transparent',
    // Repli et dépli : la largeur glisse, les icônes restent en place, les libellés s'effacent.
    transitionProperty: 'width',
    transitionDuration: '260ms',
    transitionTimingFunction: tokens.curveEasyEase
  },
  expanded: { width: '260px' },
  collapsed: { width: '64px' },
  toggleRow: { padding: '0 0 4px' },
  toggle: { width: '48px', padding: 0, justifyContent: 'center' },
  group: { display: 'flex', flexDirection: 'column', gap: '2px', paddingBottom: '8px' },
  // En-tête de groupe : titre (déplié, 32 px) ou petit trait centré sur les icônes (replié, 17 px = 8 + 1 + 8).
  // La hauteur glisse avec la largeur du menu : l'écart entre les groupes reste régulier dans les deux états.
  groupHead: {
    position: 'relative',
    height: '32px',
    flexShrink: 0,
    transitionProperty: 'height',
    transitionDuration: '260ms',
    transitionTimingFunction: tokens.curveEasyEase
  },
  groupHeadCollapsed: { height: '17px' },
  groupTitle: {
    position: 'absolute',
    left: 0,
    bottom: '4px',
    padding: '0 14px',
    color: tokens.colorNeutralForeground1,
    whiteSpace: 'nowrap'
  },
  groupRule: {
    position: 'absolute',
    left: '12px',
    top: '8px',
    width: '24px',
    height: '1px',
    borderRadius: '1px',
    backgroundColor: win.textSecondary,
    opacity: 0.35,
    transitionProperty: 'opacity',
    transitionDuration: '200ms',
    transitionTimingFunction: tokens.curveEasyEase
  },
  // Libellés (titres, pages, gérant) : s'effacent quand le menu se replie, reviennent quand il se déplie.
  fade: { transitionProperty: 'opacity', transitionDuration: '200ms', transitionTimingFunction: tokens.curveEasyEase },
  hidden: { opacity: 0, transitionDuration: '120ms' },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '2px' },
  grow: { flexGrow: 1 },
  ellipsis: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  secondary: { color: win.textSecondary },
  item: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    boxSizing: 'border-box',
    height: '40px',
    width: '100%',
    padding: '0 14px',
    border: 'none',
    borderRadius: win.radiusControl,
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground1,
    fontFamily: 'inherit',
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    textAlign: 'left',
    cursor: 'pointer',
    transitionProperty: 'background-color',
    transitionDuration: '150ms',
    transitionTimingFunction: tokens.curveEasyEase,
    ':hover': { backgroundColor: win.itemHover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' }
  },
  selected: { fontWeight: tokens.fontWeightSemibold },
  // Trait de la page ouverte, au bord gauche, dans la couleur d'accent (noir en clair, blanc en sombre).
  indicator: {
    position: 'absolute',
    left: '-8px',
    top: '10px',
    bottom: '10px',
    width: '3px',
    borderRadius: '2px',
    backgroundColor: tokens.colorBrandBackground,
    // Arrivée sur une page : le trait se déploie depuis son centre.
    animationName: { from: { opacity: 0, transform: 'scaleY(0.2)' }, to: { opacity: 1, transform: 'none' } },
    animationDuration: '260ms',
    animationTimingFunction: tokens.curveDecelerateMax
  },
  icon: { display: 'flex', fontSize: '20px', flexShrink: 0, color: win.textSecondary },
  iconSelected: { color: tokens.colorNeutralForeground1 },
  // Encart des routeurs, au-dessus de Réglages.
  summary: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    margin: `0 0 ${tokens.spacingVerticalS}`,
    padding: '12px',
    borderRadius: win.radiusCard,
    backgroundColor: win.subtle,
    // Fenêtre basse : l'encart cède la place au menu (le tableau de bord donne le même résumé).
    '@media (max-height: 820px)': { display: 'none' },
    animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
    animationDuration: '200ms',
    animationDelay: '120ms',
    animationFillMode: 'both'
  },
  track: { height: '4px', borderRadius: '2px', backgroundColor: win.track, overflow: 'hidden' },
  bar: {
    height: '100%',
    borderRadius: '2px',
    backgroundColor: tokens.colorBrandBackground,
    transformOrigin: 'left',
    // Remplissage à l'arrivée, puis glissement quand la valeur change.
    animationName: { from: { transform: 'scaleX(0)' }, to: { transform: 'none' } },
    animationDuration: '700ms',
    animationTimingFunction: tokens.curveDecelerateMax,
    transitionProperty: 'width',
    transitionDuration: '500ms',
    transitionTimingFunction: tokens.curveDecelerateMax
  },
  account: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    padding: '12px 4px 4px'
  },
  avatar: {
    display: 'flex',
    viewTransitionName: 'start-avatar',
    borderRadius: '50%',
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` }
  },
  names: { display: 'flex', flexDirection: 'column', minWidth: 0 }
})

export function NavMenu(props: {
  page: PageId
  collapsed: boolean
  onNavigate: (page: PageId) => void
  onToggle: () => void
}) {
  const styles = useStyles()
  const { businessName, managerName } = useIdentity()
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  const summary = routerSummary(routers, statuses)
  const business = businessName || t('app.name')

  const withTooltip = (label: string, node: ReactElement): ReactElement =>
    props.collapsed ? (
      // Replié : l'info-bulle porte le nom (et le donne au Narrateur).
      <Tooltip content={label} relationship="label" positioning="after">
        {node}
      </Tooltip>
    ) : (
      node
    )

  const item = (id: PageId, Icon: FluentIcon): ReactElement => {
    const selected = id === props.page
    const label = t(`nav.${id}`)
    return (
      <li key={id}>
        {withTooltip(
          label,
          <button
            type="button"
            className={mergeClasses(styles.item, selected && styles.selected)}
            aria-current={selected ? 'page' : undefined}
            onClick={() => props.onNavigate(id)}
          >
            {selected ? <span className={styles.indicator} aria-hidden /> : null}
            <span className={mergeClasses(styles.icon, selected && styles.iconSelected)} aria-hidden>
              <Icon />
            </span>
            <span className={mergeClasses(styles.ellipsis, styles.fade, props.collapsed && styles.hidden)}>
              {label}
            </span>
          </button>
        )}
      </li>
    )
  }

  return (
    <nav
      data-guide="window.menu"
      data-guide-pass
      aria-label={t('shell.navigation')}
      className={mergeClasses(styles.root, props.collapsed ? styles.collapsed : styles.expanded)}
    >
      <div className={styles.toggleRow}>
        <Tooltip
          content={`${t(props.collapsed ? 'shell.openMenu' : 'shell.closeMenu')} (Ctrl+B)`}
          relationship="label"
          positioning="after"
        >
          <button
            type="button"
            className={mergeClasses(styles.item, styles.toggle)}
            aria-expanded={!props.collapsed}
            onClick={props.onToggle}
          >
            <span className={mergeClasses(styles.icon, styles.iconSelected)} aria-hidden>
              <Navigation20Regular />
            </span>
          </button>
        </Tooltip>
      </div>

      <div className={styles.grow}>
        {NAV_GROUPS.map((group) => {
          const title = t(`nav.groups.${group.key}`)
          return (
            <div key={group.key} className={styles.group} role="group" aria-label={title}>
              <div className={mergeClasses(styles.groupHead, props.collapsed && styles.groupHeadCollapsed)} aria-hidden>
                <Body1Strong className={mergeClasses(styles.groupTitle, styles.fade, props.collapsed && styles.hidden)}>
                  {title}
                </Body1Strong>
                <span className={mergeClasses(styles.groupRule, !props.collapsed && styles.hidden)} />
              </div>
              <ul className={styles.list}>{group.pages.map(({ id, Icon }) => item(id, Icon))}</ul>
            </div>
          )
        })}
      </div>

      {props.collapsed ? null : (
        <section className={styles.summary} aria-label={t('shell.routersCard.title')}>
          <Body1 className={styles.secondary}>{t('shell.routersCard.title')}</Body1>
          <Body1Strong>
            {summary.total === 0
              ? t('shell.routersCard.none')
              : t('shell.routersCard.online', { online: summary.online, total: summary.total })}
          </Body1Strong>
          {summary.total > 0 ? (
            <>
              <div className={styles.track} aria-hidden>
                <div className={styles.bar} style={{ width: `${availabilityPercent(summary)}%` }} />
              </div>
              <Body1 className={styles.secondary}>
                {summary.offline > 0
                  ? t('shell.routersCard.offline', { n: summary.offline })
                  : t('shell.routersCard.allOnline')}
              </Body1>
            </>
          ) : null}
        </section>
      )}

      <div data-guide="window.settings">
        <ul className={styles.list}>{item('settings', SETTINGS_ICON)}</ul>
        <div className={styles.account}>
          {props.collapsed ? (
            <Tooltip
              content={managerName ? `${managerName}, ${business}` : business}
              relationship="label"
              positioning="after"
            >
              <span tabIndex={0} className={styles.avatar}>
                <Avatar name={managerName || business} size={40} color="brand" />
              </span>
            </Tooltip>
          ) : (
            <span className={styles.avatar}>
              <Avatar name={managerName || business} size={40} color="brand" aria-hidden />
            </span>
          )}
          <span className={mergeClasses(styles.names, styles.fade, props.collapsed && styles.hidden)}>
            <Body1Strong className={styles.ellipsis}>{managerName || business}</Body1Strong>
            <Body1 className={mergeClasses(styles.ellipsis, styles.secondary)}>{business}</Body1>
          </span>
        </div>
      </div>
    </nav>
  )
}
