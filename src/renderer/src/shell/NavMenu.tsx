import {
  Body1,
  Body1Strong,
  makeStyles,
  mergeClasses,
  NavDrawer,
  NavDrawerBody,
  NavDrawerFooter,
  NavDrawerHeader,
  NavItem,
  tokens
} from '@fluentui/react-components'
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
import { BrandMark } from '../components/BrandMark'
import { useIdentity } from '../hooks/useIdentity'
import { win } from '../win11'

export type PageId =
  'dashboard' | 'tickets' | 'profiles' | 'active' | 'sales' | 'cash' | 'traffic' | 'network' | 'pppoe' | 'settings'

const PAGES: { id: Exclude<PageId, 'settings'>; Icon: FluentIcon }[] = [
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

// Aspect Windows 11 : volet posé sur Mica, entrées sans fond au repos, Réglages en bas.
const useStyles = makeStyles({
  drawer: { background: 'transparent', borderRight: 'none', width: '264px' },
  identity: {
    display: 'grid',
    gridTemplateColumns: '48px minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalL}`
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    boxSizing: 'border-box'
  },
  names: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  ellipsis: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  manager: { color: win.textSecondary },
  item: {
    backgroundColor: 'transparent',
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover },
    ':active': { backgroundColor: tokens.colorSubtleBackgroundPressed }
  },
  selected: { backgroundColor: tokens.colorSubtleBackgroundSelected },
  // Même retrait que le corps du menu (10 px à gauche, 4 px à droite), séparé par un trait.
  footer: {
    paddingLeft: '10px',
    paddingRight: '4px',
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    borderTop: `1px solid ${win.divider}`
  }
})

export function NavMenu(props: { page: PageId; open: boolean; onNavigate: (page: PageId) => void }) {
  const styles = useStyles()
  const { businessName, managerName } = useIdentity()
  const item = (id: PageId, Icon: FluentIcon) => (
    <NavItem
      key={id}
      value={id}
      icon={<Icon />}
      className={mergeClasses(styles.item, id === props.page && styles.selected)}
    >
      {t(`nav.${id}`)}
    </NavItem>
  )
  return (
    <NavDrawer
      type="inline"
      open={props.open}
      selectedValue={props.page}
      onNavItemSelect={(_e, data) => props.onNavigate(data.value as PageId)}
      className={styles.drawer}
    >
      <NavDrawerHeader>
        <div className={styles.identity}>
          <span className={styles.tile}>
            <BrandMark height={16} />
          </span>
          <span className={styles.names}>
            <Body1Strong className={styles.ellipsis}>{businessName || t('app.name')}</Body1Strong>
            {managerName ? (
              <Body1 className={mergeClasses(styles.ellipsis, styles.manager)}>
                {t('auth.manager', { name: managerName })}
              </Body1>
            ) : null}
          </span>
        </div>
      </NavDrawerHeader>
      <NavDrawerBody>{PAGES.map(({ id, Icon }) => item(id, Icon))}</NavDrawerBody>
      <NavDrawerFooter className={styles.footer}>{item('settings', Settings20Regular)}</NavDrawerFooter>
    </NavDrawer>
  )
}
