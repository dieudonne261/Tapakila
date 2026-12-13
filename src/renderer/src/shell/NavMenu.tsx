import { makeStyles, mergeClasses, NavDrawer, NavDrawerBody, NavItem, tokens } from '@fluentui/react-components'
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
import { t } from '../../../shared/i18n'

export type PageId =
  | 'dashboard'
  | 'tickets'
  | 'profiles'
  | 'active'
  | 'sales'
  | 'cash'
  | 'traffic'
  | 'network'
  | 'pppoe'
  | 'settings'

const PAGES: { id: PageId; Icon: FluentIcon }[] = [
  { id: 'dashboard', Icon: Home20Regular },
  { id: 'tickets', Icon: TicketDiagonal20Regular },
  { id: 'profiles', Icon: Tag20Regular },
  { id: 'active', Icon: PeopleCommunity20Regular },
  { id: 'sales', Icon: ChartMultiple20Regular },
  { id: 'cash', Icon: Money20Regular },
  { id: 'traffic', Icon: DataTrending20Regular },
  { id: 'network', Icon: Router20Regular },
  { id: 'pppoe', Icon: PlugConnected20Regular },
  { id: 'settings', Icon: Settings20Regular }
]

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

// Aspect Windows 11 : menu transparent sur Mica, entrées sans fond au repos.
const useStyles = makeStyles({
  drawer: { background: 'transparent', borderRight: 'none', width: '240px' },
  item: {
    backgroundColor: 'transparent',
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover },
    ':active': { backgroundColor: tokens.colorSubtleBackgroundPressed }
  },
  selected: { backgroundColor: tokens.colorSubtleBackgroundSelected }
})

export function NavMenu(props: { page: PageId; open: boolean; onNavigate: (page: PageId) => void }) {
  const styles = useStyles()
  return (
    <NavDrawer
      type="inline"
      open={props.open}
      selectedValue={props.page}
      onNavItemSelect={(_e, data) => props.onNavigate(data.value as PageId)}
      className={styles.drawer}
    >
      <NavDrawerBody>
        {PAGES.map(({ id, Icon }) => (
          <NavItem
            key={id}
            value={id}
            icon={<Icon />}
            className={mergeClasses(styles.item, id === props.page && styles.selected)}
          >
            {t(`nav.${id}`)}
          </NavItem>
        ))}
      </NavDrawerBody>
    </NavDrawer>
  )
}
