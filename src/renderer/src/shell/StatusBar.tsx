import {
  makeStyles,
  Menu,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  mergeClasses,
  tokens
} from '@fluentui/react-components'
import {
  ArrowSyncCircle16Filled,
  CheckmarkCircle16Filled,
  DismissCircle16Filled,
  Person16Regular,
  Router20Regular,
  WeatherMoon20Regular,
  WeatherSunny20Regular,
  Desktop20Regular
} from '@fluentui/react-icons'
import type { ComponentProps, ReactNode } from 'react'
import { THEME_MODES, type ThemeMode } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { useIdentity } from '../hooks/useIdentity'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { win } from '../win11'
import type { Navigate } from './routes'
import { routerSummary } from './shell-logic'

export const STATUS_BAR_HEIGHT = 28

const THEME_ICONS = { system: Desktop20Regular, light: WeatherSunny20Regular, dark: WeatherMoon20Regular } as const

// Barre d'état de VS Code : fine, sur toute la largeur, éléments cliquables à gauche et à droite.
const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    height: `${STATUS_BAR_HEIGHT}px`,
    boxSizing: 'border-box',
    padding: `0 ${tokens.spacingHorizontalS}`,
    backgroundColor: win.chrome,
    borderTop: `1px solid ${win.border}`,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    color: tokens.colorNeutralForeground2
  },
  side: { display: 'flex', alignItems: 'stretch', minWidth: 0 },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: `0 ${tokens.spacingHorizontalS}`,
    border: 'none',
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    ':hover': { backgroundColor: win.itemHover, color: tokens.colorNeutralForeground1 },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' }
  },
  static: { cursor: 'default', ':hover': { backgroundColor: 'transparent', color: 'inherit' } },
  icon: { display: 'flex', fontSize: '16px', flexShrink: 0 },
  success: { color: win.success },
  caution: { color: win.caution },
  critical: { color: win.critical }
})

function Item(props: ComponentProps<'button'> & { children: ReactNode }) {
  const styles = useStyles()
  const { className, ...rest } = props
  return <button type="button" {...rest} className={mergeClasses(styles.item, className)} />
}

export function StatusBar(props: {
  theme: ThemeMode
  onTheme: (theme: ThemeMode) => void
  onNavigate: Navigate
  version: string
}) {
  const styles = useStyles()
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  const { managerName } = useIdentity()
  const summary = routerSummary(routers, statuses)
  const ThemeIcon = THEME_ICONS[props.theme]

  let routerIcon: ReactNode = <Router20Regular className={styles.icon} />
  if (summary.total > 0) {
    if (summary.offline > 0)
      routerIcon = <DismissCircle16Filled className={mergeClasses(styles.icon, styles.critical)} />
    else if (summary.online === summary.total)
      routerIcon = <CheckmarkCircle16Filled className={mergeClasses(styles.icon, styles.success)} />
    else routerIcon = <ArrowSyncCircle16Filled className={mergeClasses(styles.icon, styles.caution)} />
  }

  return (
    <footer className={styles.root} aria-label={t('shell.statusBar')}>
      <div className={styles.side}>
        <Item
          onClick={() =>
            props.onNavigate(summary.total === 0 ? { page: 'settings', section: 'routers' } : { page: 'dashboard' })
          }
        >
          {routerIcon}
          {summary.total === 0
            ? t('shell.status.noRouter')
            : t('shell.status.routers', { online: summary.online, total: summary.total })}
        </Item>
      </div>
      <div className={styles.side}>
        {managerName ? (
          <Item onClick={() => props.onNavigate({ page: 'settings', section: 'account' })}>
            <Person16Regular className={styles.icon} />
            {t('shell.status.manager', { name: managerName })}
          </Item>
        ) : null}
        <Menu
          checkedValues={{ theme: [props.theme] }}
          onCheckedValueChange={(_e, data) => data.checkedItems[0] && props.onTheme(data.checkedItems[0] as ThemeMode)}
          positioning="above-end"
        >
          <MenuTrigger disableButtonEnhancement>
            <Item>
              <ThemeIcon className={styles.icon} />
              {t('shell.status.theme', { theme: t(`theme.${props.theme}`) })}
            </Item>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              {THEME_MODES.map((mode) => {
                const Icon = THEME_ICONS[mode]
                return (
                  <MenuItemRadio key={mode} name="theme" value={mode} icon={<Icon />}>
                    {t(`theme.${mode}`)}
                  </MenuItemRadio>
                )
              })}
            </MenuList>
          </MenuPopover>
        </Menu>
        {props.version ? (
          <span className={mergeClasses(styles.item, styles.static)}>
            {t('shell.status.version', { version: props.version })}
          </span>
        ) : null}
      </div>
    </footer>
  )
}
