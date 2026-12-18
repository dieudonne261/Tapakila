import {
  Button,
  Menu,
  MenuDivider,
  MenuItem,
  MenuItemCheckbox,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Tooltip
} from '@fluentui/react-components'
import { ArrowExit20Regular, Info20Regular, MoreHorizontal20Regular, PanelBottom20Regular } from '@fluentui/react-icons'
import { t } from '../../../shared/i18n'

/** Menu « Plus d'options » de la barre de titre : ce qui n'a pas de bouton ailleurs. */
export function MoreMenu(props: {
  statusBarVisible: boolean
  onToggleStatusBar: () => void
  onAbout: () => void
  onQuit: () => void
}) {
  return (
    <Menu
      checkedValues={{ layout: props.statusBarVisible ? ['status'] : [] }}
      onCheckedValueChange={() => props.onToggleStatusBar()}
      positioning="below-end"
    >
      <MenuTrigger disableButtonEnhancement>
        <Tooltip content={t('shell.more')} relationship="label">
          <Button className="no-drag" appearance="subtle" icon={<MoreHorizontal20Regular />} />
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItemCheckbox name="layout" value="status" icon={<PanelBottom20Regular />}>
            {t('shell.statusBar')}
          </MenuItemCheckbox>
          <MenuItem icon={<Info20Regular />} onClick={props.onAbout}>
            {t('shell.menus.about')}
          </MenuItem>
          <MenuDivider />
          <MenuItem icon={<ArrowExit20Regular />} secondaryContent="Alt+F4" onClick={props.onQuit}>
            {t('shell.menus.quit')}
          </MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}
