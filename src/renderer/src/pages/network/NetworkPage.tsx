import {
  Body1,
  Button,
  createTableColumn,
  makeStyles,
  SearchBox,
  Tab,
  TabList,
  Toast,
  ToastTitle,
  tokens,
  Tooltip,
  useToastController,
  type TableColumnDefinition
} from '@fluentui/react-components'
import { Add20Regular, Delete20Regular, LockOpen20Regular, Pin20Regular, PinOff20Regular, Prohibited20Regular } from '@fluentui/react-icons'
import { useCallback, useMemo, useState } from 'react'
import type { AccessAction, AccessEntry, HotspotCookie, LeaseView, RouterView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { byAddress } from '../../../../shared/network'
import type { Result } from '../../../../shared/result'
import { shortDuration } from '../../active/active-list'
import { api } from '../../api'
import { CellText } from '../../components/CellText'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ListGrid } from '../../components/ListGrid'
import { Page } from '../../components/Page'
import { EmptyList, NoRouterPage, RefreshActions, RouterMessages } from '../../components/RouterPage'
import { usePolling } from '../../hooks/usePolling'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import { shownRows } from '../../network/network-view'
import type { Navigate } from '../../shell/routes'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { AccessDialog } from './AccessDialog'

const REFRESH_MS = 30_000
const WIDE = ['name', 'user']

const useStyles = makeStyles({
  bar: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacingHorizontalM },
  tabs: { marginLeft: '-10px', marginRight: 'auto' },
  search: { width: '240px' },
  secondary: { color: win.textSecondary },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS }
})

type TabId = 'access' | 'leases' | 'cookies'

interface Pending {
  title: string
  message: string
  confirm: string
  run: () => Promise<void>
}

export function NetworkPage(props: { onNavigate: Navigate }) {
  const { router } = useSelectedRouter()
  if (!router) return <NoRouterPage title={t('network.title')} onNavigate={props.onNavigate} />
  return <RouterNetwork key={router.id} router={router} />
}

const text = (a: string, b: string): number => a.localeCompare(b, 'fr', { numeric: true })
const accessLabel = (a: AccessEntry): string => a.name || a.mac || a.address
const leaseLabel = (l: LeaseView): string => l.name || l.mac

function RouterNetwork({ router }: { router: RouterView }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const routerId = router.id
  const status = useRouterStatuses().get(routerId)
  const online = status?.state === 'online'
  const [tab, setTab] = useState<TabId>('access')
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)

  const live = (id: TabId) => ({ enabled: online, live: tab === id, intervalMs: REFRESH_MS })
  const access = usePolling(useCallback(() => api.network.access({ routerId }), [routerId]), live('access'))
  const leases = usePolling(useCallback(() => api.network.leases({ routerId }), [routerId]), live('leases'))
  const cookies = usePolling(useCallback(() => api.network.cookies({ routerId }), [routerId]), live('cookies'))
  const shown = { access, leases, cookies }[tab]

  const [refreshAccess, refreshLeases, refreshCookies] = [access.refresh, leases.refresh, cookies.refresh]
  const refreshAll = useCallback(
    () => Promise.all([refreshAccess(), refreshLeases(), refreshCookies()]),
    [refreshAccess, refreshLeases, refreshCookies]
  )

  const toast = useCallback(
    (title: string, ok: boolean): void => {
      dispatchToast(
        <Toast>
          <ToastTitle>{title}</ToastTitle>
        </Toast>,
        { intent: ok ? 'success' : 'error', timeout: ok ? 3000 : 6000 }
      )
    },
    [dispatchToast]
  )

  /** Action, puis listes relues : après une erreur aussi, l'écran montre l'état réel. */
  const act = useCallback(
    async (call: () => Promise<Result<void>>, success: string): Promise<void> => {
      setBusy(true)
      const res = await call()
      toast(res.ok ? success : errorMessage(res.code, res.detail), res.ok)
      await refreshAll()
      setBusy(false)
    },
    [toast, refreshAll]
  )

  const changeAccess = useCallback(
    (entry: AccessEntry, action: AccessAction): void => {
      const { id, mac, address } = entry
      const name = accessLabel(entry)
      const run = (): Promise<void> =>
        act(() => api.network.changeAccess({ routerId, id, mac, address, action }), t(`network.done.${action}`, { name }))
      if (action === 'remove') {
        const message = t(`network.removeMessage.${entry.type}`, { name })
        setPending({ title: t('network.remove'), message, confirm: t('network.remove'), run })
      } else if (action === 'enable' && entry.type === 'blocked') {
        setPending({ title: t('network.block'), message: t('network.blockMessage', { name }), confirm: t('network.block'), run })
      } else void run()
    },
    [act, routerId]
  )

  const changeLease = useCallback(
    (lease: LeaseView): void => {
      const { id, mac, address } = lease
      const fixed = !lease.fixed
      const name = leaseLabel(lease)
      const run = (): Promise<void> =>
        act(
          () => api.network.changeLease({ routerId, id, mac, fixed }),
          t(fixed ? 'network.done.keep' : 'network.done.release', { name, address })
        )
      if (fixed) void run()
      else {
        const message = t('network.releaseMessage', { name, address })
        setPending({ title: t('network.release'), message, confirm: t('network.release'), run })
      }
    },
    [act, routerId]
  )

  const removeCookie = useCallback(
    ({ id, user }: HotspotCookie): void =>
      setPending({
        title: t('network.removeCookie'),
        message: t('network.cookieMessage', { user }),
        confirm: t('network.remove'),
        run: () => act(() => api.network.removeCookie({ routerId, id, user }), t('network.done.cookie', { user }))
      }),
    [act, routerId]
  )

  const blocked = !online || busy
  const accessColumns = useMemo<TableColumnDefinition<AccessEntry>[]>(
    () => [
      createTableColumn<AccessEntry>({
        columnId: 'name',
        compare: (a, b) => text(a.name, b.name),
        renderHeaderCell: () => t('network.columns.name'),
        renderCell: (a) => <CellText text={a.name || t('network.unnamed')} />
      }),
      createTableColumn<AccessEntry>({
        columnId: 'device',
        compare: (a, b) => text(a.mac || a.address, b.mac || b.address),
        renderHeaderCell: () => t('network.columns.device'),
        renderCell: (a) => (
          <div>
            {a.mac ? <div>{a.mac}</div> : null}
            {a.address ? <div>{a.address}</div> : null}
          </div>
        )
      }),
      createTableColumn<AccessEntry>({
        columnId: 'type',
        compare: (a, b) => text(t(`network.types.${a.type}`), t(`network.types.${b.type}`)),
        renderHeaderCell: () => t('network.columns.type'),
        renderCell: (a) => (
          <div>
            <div>{t(`network.types.${a.type}`)}</div>
            {a.enabled ? null : <div className={styles.secondary}>{t('network.disabled')}</div>}
          </div>
        )
      }),
      createTableColumn<AccessEntry>({
        columnId: 'actions',
        renderHeaderCell: () => t('network.columns.actions'),
        renderCell: (a) => (
          <div className={styles.actions}>
            <Tooltip content={t(a.enabled ? 'network.disable' : 'network.enable')} relationship="label">
              <Button
                appearance="subtle"
                data-guide="network.toggle"
                icon={a.enabled ? <Prohibited20Regular /> : <LockOpen20Regular />}
                disabled={blocked}
                onClick={() => changeAccess(a, a.enabled ? 'disable' : 'enable')}
              />
            </Tooltip>
            <Tooltip content={t('network.remove')} relationship="label">
              <Button
                appearance="subtle"
                data-guide="network.toggle"
                icon={<Delete20Regular />}
                disabled={blocked}
                onClick={() => changeAccess(a, 'remove')}
              />
            </Tooltip>
          </div>
        )
      })
    ],
    [styles, blocked, changeAccess]
  )

  const leaseColumns = useMemo<TableColumnDefinition<LeaseView>[]>(
    () => [
      createTableColumn<LeaseView>({
        columnId: 'name',
        compare: (a, b) => text(a.name, b.name),
        renderHeaderCell: () => t('network.columns.deviceName'),
        renderCell: (l) => <CellText text={l.name || t('network.unnamed')} />
      }),
      createTableColumn<LeaseView>({
        columnId: 'address',
        compare: (a, b) => byAddress(a.address, b.address),
        renderHeaderCell: () => t('network.columns.address'),
        renderCell: (l) => l.address
      }),
      createTableColumn<LeaseView>({
        columnId: 'mac',
        compare: (a, b) => text(a.mac, b.mac),
        renderHeaderCell: () => t('network.columns.mac'),
        renderCell: (l) => l.mac
      }),
      createTableColumn<LeaseView>({
        columnId: 'kind',
        compare: (a, b) => Number(b.fixed) - Number(a.fixed),
        renderHeaderCell: () => t('network.columns.kind'),
        renderCell: (l) => t(l.fixed ? 'network.fixed' : 'network.automatic')
      }),
      createTableColumn<LeaseView>({
        columnId: 'lastSeen',
        compare: (a, b) => (a.lastSeen ?? Infinity) - (b.lastSeen ?? Infinity) || 0,
        renderHeaderCell: () => t('network.columns.lastSeen'),
        renderCell: (l) =>
          l.lastSeen === null ? t('network.never') : t('network.ago', { time: shortDuration(l.lastSeen) })
      }),
      createTableColumn<LeaseView>({
        columnId: 'actions',
        renderHeaderCell: () => t('network.columns.actions'),
        renderCell: (l) => (
          <Tooltip content={t(l.fixed ? 'network.release' : 'network.keep')} relationship="label">
            <Button
              appearance="subtle"
              data-guide="network.keep"
              icon={l.fixed ? <PinOff20Regular /> : <Pin20Regular />}
              disabled={blocked}
              onClick={() => changeLease(l)}
            />
          </Tooltip>
        )
      })
    ],
    [blocked, changeLease]
  )

  const cookieColumns = useMemo<TableColumnDefinition<HotspotCookie>[]>(
    () => [
      createTableColumn<HotspotCookie>({
        columnId: 'user',
        compare: (a, b) => text(a.user, b.user),
        renderHeaderCell: () => t('network.columns.user'),
        renderCell: (c) => <CellText text={c.user} />
      }),
      createTableColumn<HotspotCookie>({
        columnId: 'mac',
        compare: (a, b) => text(a.mac, b.mac),
        renderHeaderCell: () => t('network.columns.mac'),
        renderCell: (c) => c.mac
      }),
      createTableColumn<HotspotCookie>({
        columnId: 'expiresIn',
        compare: (a, b) => (a.expiresIn ?? 0) - (b.expiresIn ?? 0),
        renderHeaderCell: () => t('network.columns.expiresIn'),
        renderCell: (c) => (c.expiresIn === null ? '—' : shortDuration(c.expiresIn))
      }),
      createTableColumn<HotspotCookie>({
        columnId: 'actions',
        renderHeaderCell: () => t('network.columns.actions'),
        renderCell: (c) => (
          <Tooltip content={t('network.removeCookie')} relationship="label">
            <Button appearance="subtle" icon={<Delete20Regular />} disabled={blocked} onClick={() => removeCookie(c)} />
          </Tooltip>
        )
      })
    ],
    [blocked, removeCookie]
  )

  const accessRows = shownRows(access.data ?? [], search, (a) => [a.name, a.mac, a.address])
  const leaseRows = shownRows(leases.data ?? [], search, (l) => [l.name, l.address, l.mac])
  const cookieRows = shownRows(cookies.data ?? [], search, (c) => [c.user, c.mac])
  const list = { access: accessRows, leases: leaseRows, cookies: cookieRows }[tab]
  const label = (id: TabId, data: readonly unknown[] | null): string =>
    data ? t('active.tabCount', { tab: t(`network.tabs.${id}`), n: data.length }) : t(`network.tabs.${id}`)
  const grid = { wide: WIDE, minWidth: 780, stale: !online }

  return (
    <Page
      title={t('network.title')}
      subtitle={t('profiles.subtitle', { router: router.name })}
      actions={<RefreshActions at={shown.updatedAt} online={online} onRefresh={refreshAll} />}
    >
      <RouterMessages router={router} status={status} error={shown.error} />
      <div className={styles.bar}>
        <TabList className={styles.tabs} selectedValue={tab} onTabSelect={(_e, d) => setTab(d.value as TabId)}>
          <Tab value="access" data-guide="network.access" data-guide-go="network.access">{label('access', access.data)}</Tab>
          <Tab value="leases" data-guide="network.leases" data-guide-go="network.leases">{label('leases', leases.data)}</Tab>
          <Tab value="cookies" data-guide="network.cookies" data-guide-go="network.cookies">{label('cookies', cookies.data)}</Tab>
        </TabList>
        <SearchBox
          className={styles.search}
          aria-label={t('active.search')}
          placeholder={t('active.search')}
          dismiss={{ 'aria-label': t('active.clearSearch') }}
          value={search}
          maxLength={60}
          onChange={(_e, d) => setSearch(d.value)}
        />
        {tab === 'access' ? (
          <Button
            data-guide="network.add"
            data-guide-go="network.add"
            appearance="primary"
            icon={<Add20Regular />}
            disabled={blocked || !access.data}
            onClick={() => setAdding(true)}
          >
            {t('network.add.action')}
          </Button>
        ) : null}
      </div>
      <Body1 className={styles.secondary}>{t(`network.about.${tab}`)}</Body1>
      {shown.data && list.total === 0 ? (
        <EmptyList text={t(shown.data.length === 0 ? `network.empty.${tab}` : 'active.noMatch')} />
      ) : null}
      {list.total > list.rows.length ? (
        <Body1 className={styles.secondary}>{t('network.limited', { shown: list.rows.length, total: list.total })}</Body1>
      ) : null}
      {tab === 'access' && accessRows.total > 0 ? (
        <ListGrid key="access" label={t('network.tabs.access')} items={accessRows.rows} columns={accessColumns} rowId={(a) => a.id} sortBy="name" {...grid} />
      ) : null}
      {tab === 'leases' && leaseRows.total > 0 ? (
        <ListGrid key="leases" label={t('network.tabs.leases')} items={leaseRows.rows} columns={leaseColumns} rowId={(l) => l.id} sortBy="address" {...grid} />
      ) : null}
      {tab === 'cookies' && cookieRows.total > 0 ? (
        <ListGrid key="cookies" label={t('network.tabs.cookies')} items={cookieRows.rows} columns={cookieColumns} rowId={(c) => c.id} sortBy="user" {...grid} />
      ) : null}
      {adding ? (
        <AccessDialog
          routerId={routerId}
          taken={(access.data ?? []).map((a) => a.mac)}
          onClose={() => {
            setAdding(false)
            // Accès écrit mais appareil pas encore coupé : la liste doit montrer l'état réel.
            void refreshAll()
          }}
          onDone={({ name, type }) => {
            setAdding(false)
            toast(t(`network.added.${type}`, { name }), true)
            void refreshAll()
          }}
        />
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        title={pending?.title ?? ''}
        message={pending?.message ?? ''}
        confirmLabel={pending?.confirm ?? ''}
        onConfirm={async () => {
          await pending?.run()
          setPending(null)
        }}
        onCancel={() => setPending(null)}
      />
    </Page>
  )
}
