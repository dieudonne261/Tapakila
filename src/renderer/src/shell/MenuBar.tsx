import {
  Button,
  makeStyles,
  Menu,
  MenuDivider,
  MenuGroup,
  MenuGroupHeader,
  MenuItem,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuList,
  MenuPopover,
  MenuTrigger,
  mergeClasses,
  tokens,
  type MenuProps
} from '@fluentui/react-components'
import {
  ArrowExit20Regular,
  Info20Regular,
  LockClosed20Regular,
  PanelBottom20Regular,
  PanelLeft20Regular
} from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import { THEME_MODES, type ThemeMode } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { PAGES, SETTINGS_ICON, type PageId } from './NavMenu'

const useStyles = makeStyles({
  // Texte à 14 px (cahier des charges), boutons compacts comme les menus de VS Code.
  trigger: {
    minWidth: 'auto',
    height: '28px',
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    fontWeight: tokens.fontWeightRegular
  }
})

export interface MenuBarProps {
  navCollapsed: boolean
  statusBarVisible: boolean
  theme: ThemeMode
  onToggleNav: () => void
  onToggleStatusBar: () => void
  onTheme: (theme: ThemeMode) => void
  onNavigate: (page: PageId) => void
  onLock: () => void
  onQuit: () => void
  onAbout: () => void
}

/** Menus de la barre de titre, comme ceux de VS Code : Fichier, Affichage, Aller, Aide. */
export function MenuBar(props: MenuBarProps) {
  const styles = useStyles()
  const top = (label: string, list: ReactNode, menuProps?: Partial<MenuProps>) => (
    <Menu {...menuProps}>
      <MenuTrigger disableButtonEnhancement>
        <Button className={mergeClasses(styles.trigger, 'no-drag')} appearance="subtle">
          {label}
        </Button>
      </MenuTrigger>
      <MenuPopover>{list}</MenuPopover>
    </Menu>
  )

  const layout = [...(props.navCollapsed ? [] : ['nav']), ...(props.statusBarVisible ? ['status'] : [])]

  return (
    <>
      {top(
        t('shell.menus.file'),
        <MenuList>
          <MenuItem icon={<LockClosed20Regular />} secondaryContent="Ctrl+L" onClick={props.onLock}>
            {t('shell.lock')}
          </MenuItem>
          <MenuDivider />
          <MenuItem icon={<ArrowExit20Regular />} secondaryContent="Alt+F4" onClick={props.onQuit}>
            {t('shell.menus.quit')}
          </MenuItem>
        </MenuList>
      )}
      {top(
        t('shell.menus.view'),
        <MenuList
          checkedValues={{ layout, theme: [props.theme] }}
          onCheckedValueChange={(_e, data) => {
            if (data.name === 'layout') {
              if (data.checkedItems.includes('nav') === props.navCollapsed) props.onToggleNav()
              if (data.checkedItems.includes('status') !== props.statusBarVisible) props.onToggleStatusBar()
            } else if (data.name === 'theme' && data.checkedItems[0]) {
              props.onTheme(data.checkedItems[0] as ThemeMode)
            }
          }}
        >
          <MenuItemCheckbox name="layout" value="nav" icon={<PanelLeft20Regular />} secondaryContent="Ctrl+B">
            {t('shell.menus.navExpanded')}
          </MenuItemCheckbox>
          <MenuItemCheckbox name="layout" value="status" icon={<PanelBottom20Regular />}>
            {t('shell.statusBar')}
          </MenuItemCheckbox>
          <MenuDivider />
          <MenuGroup>
            <MenuGroupHeader>{t('shell.menus.theme')}</MenuGroupHeader>
            {THEME_MODES.map((mode) => (
              <MenuItemRadio key={mode} name="theme" value={mode}>
                {t(`theme.${mode}`)}
              </MenuItemRadio>
            ))}
          </MenuGroup>
        </MenuList>
      )}
      {top(
        t('shell.menus.go'),
        <MenuList>
          {PAGES.map(({ id, Icon }) => (
            <MenuItem key={id} icon={<Icon />} onClick={() => props.onNavigate(id)}>
              {t(`nav.${id}`)}
            </MenuItem>
          ))}
          <MenuDivider />
          <MenuItem icon={<SETTINGS_ICON />} secondaryContent="Ctrl+," onClick={() => props.onNavigate('settings')}>
            {t('nav.settings')}
          </MenuItem>
        </MenuList>
      )}
      {top(
        t('shell.menus.help'),
        <MenuList>
          <MenuItem icon={<Info20Regular />} onClick={props.onAbout}>
            {t('shell.menus.about')}
          </MenuItem>
        </MenuList>
      )}
    </>
  )
}
