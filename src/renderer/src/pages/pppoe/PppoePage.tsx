import {
  Body1,
  Button,
  createTableColumn,
  Dropdown,
  makeStyles,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  MessageBar,
  MessageBarBody,
  Option,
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
import {
  Add20Regular,
  Delete20Regular,
  Edit20Regular,
  History20Regular,
  LockOpen20Regular,
  MoneyHand20Regular,
  MoreHorizontal20Regular,
  PlugDisconnected20Regular,
  Prohibited20Regular
} from '@fluentui/react-icons'
import { useCallback, useMemo, useState } from 'react'
import type { PppConnection, PppProfile, RouterView, Subscriber, SubscriberState } from '../../../../shared/api'
import { periodText, priceText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { byAddress } from '../../../../shared/network'
import type { Result } from '../../../../shared/result'
import { matchesSearch, shortDuration } from '../../active/active-list'
import { api } from '../../api'
import { CellText } from '../../components/CellText'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ListGrid } from '../../components/ListGrid'
import { Page } from '../../components/Page'
import { EmptyList, NoRouterPage, RefreshActions, RouterMessages } from '../../components/RouterPage'
import { usePolling } from '../../hooks/usePolling'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import { byState, dateText, dueText, filterSubscribers, STATES } from '../../pppoe/pppoe-view'
import type { Navigate } from '../../shell/routes'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { PayDialog } from './PayDialog'
import { PaymentsDialog } from './PaymentsDialog'
import { PppProfileDialog } from './PppProfileDialog'
import { SubscriberDialog } from './SubscriberDialog'

const REFRESH_MS = 30_000
const WIDE = ['name']
const SUBSCRIBER_GUIDE = { state: 'pppoe.state' } as const

const useStyles = makeStyles({
  bar: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacingHorizontalM },
  tabs: { marginLeft: '-10px', marginRight: 'auto' },
  search: { width: '200px' },
  state: { minWidth: '160px' },
  secondary: { color: win.textSecondary },
  late: { color: win.critical },
  soon: { color: win.caution },
  online: { color: win.success },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS }
})

type TabId = 'subscribers' | 'connections' | 'profiles'
type Open =
  | { kind: 'subscriber'; name: string | null }
  | { kind: 'pay' | 'payments'; name: string }
  | { kind: 'profile'; profile: PppProfile | null }

interface Pending {
  title: string
  message: string
  run: () => Promise<void>
}

export function PppoePage(props: { onNavigate: Navigate }) {
  const { router } = useSelectedRouter()
  if (!router) return <NoRouterPage title={t('pppoe.title')} onNavigate={props.onNavigate} />
  return <RouterPppoe key={router.id} router={router} />
}

const text = (a: string, b: string): number => a.localeCompare(b, 'fr', { numeric: true })

function RouterPppoe({ router }: { router: RouterView }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const routerId = router.id
  const status = useRouterStatuses().get(routerId)
  const online = status?.state === 'online'
  const [tab, setTab] = useState<TabId>('subscribers')
  const [search, setSearch] = useState('')
  const [state, setState] = useState<SubscriberState | ''>('')
  const [open, setOpen] = useState<Open | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)

  const live = (id: TabId) => ({ enabled: online, live: tab === id, intervalMs: REFRESH_MS })
  // Les échéances se lisent aussi routeur éteint ; `online` relance la lecture à chaque coupure ou retour.
  const subscribers = usePolling(
    useCallback(() => api.pppoe.subscribers({ routerId }), [routerId, online]),
    { ...live('subscribers'), enabled: true }
  )
  const connections = usePolling(useCallback(() => api.pppoe.connections({ routerId }), [routerId]), live('connections'))
  const profiles = usePolling(useCallback(() => api.pppoe.profiles({ routerId }), [routerId]), live('profiles'))
  const shown = { subscribers, connections, profiles }[tab]

  const [refreshSubscribers, refreshConnections, refreshProfiles] = [subscribers.refresh, connections.refresh, profiles.refresh]
  const refreshAll = useCallback(
    () => Promise.all([refreshSubscribers(), refreshConnections(), refreshProfiles()]),
    [refreshSubscribers, refreshConnections, refreshProfiles]
  )

  const toast = useCallback(
    (title: string, intent: 'success' | 'warning' | 'error' = 'success'): void => {
      dispatchToast(
        <Toast>
          <ToastTitle>{title}</ToastTitle>
        </Toast>,
        { intent, timeout: intent === 'success' ? 3000 : 8000 }
      )
    },
    [dispatchToast]
  )

  /** Action, puis listes relues : après une erreur aussi, l'écran montre l'état réel. */
  const act = useCallback(
    async (call: () => Promise<Result<void>>, success: string): Promise<void> => {
      setBusy(true)
      const res = await call()
      if (res.ok) toast(success)
      else toast(errorMessage(res.code, res.detail), 'error')
      await refreshAll()
      setBusy(false)
    },
    [toast, refreshAll]
  )

  const setEnabled = useCallback(
    (s: Subscriber, enabled: boolean): void => {
      const { id, name } = s
      if (id === null) return
      const run = (): Promise<void> =>
        act(
          () => api.pppoe.setEnabled({ routerId, id, name, enabled }),
          t(enabled ? 'pppoe.done.resume' : 'pppoe.done.suspend', { name })
        )
      if (enabled) void run()
      else setPending({ title: t('pppoe.suspend'), message: t('pppoe.suspendMessage', { name }), run })
    },
    [act, routerId]
  )

  const remove = useCallback(
    ({ id, name }: Subscriber): void =>
      setPending({
        title: t('pppoe.remove'),
        message: t(id === null ? 'pppoe.removeAbsentMessage' : 'pppoe.removeMessage', { name }),
        run: () => act(() => api.pppoe.remove({ routerId, id, name }), t('pppoe.done.remove', { name }))
      }),
    [act, routerId]
  )

  const disconnect = useCallback(
    ({ id, name }: PppConnection): void =>
      setPending({
        title: t('pppoe.disconnect'),
        message: t('pppoe.disconnectMessage', { name }),
        run: () => act(() => api.pppoe.disconnect({ routerId, id, name }), t('pppoe.done.disconnect', { name }))
      }),
    [act, routerId]
  )

  const removeProfile = useCallback(
    ({ id, name }: PppProfile): void =>
      setPending({
        title: t('pppoe.remove'),
        message: t('pppoe.removeProfileMessage', { name }),
        run: () => act(() => api.pppoe.removeProfile({ routerId, id, name }), t('pppoe.done.removeProfile', { name }))
      }),
    [act, routerId]
  )

  const list = subscribers.data
  const today = list?.today ?? ''
  const blocked = !online || busy

  const subscriberColumns = useMemo<TableColumnDefinition<Subscriber>[]>(
    () => [
      createTableColumn<Subscriber>({
        columnId: 'name',
        compare: (a, b) => text(a.name, b.name),
        renderHeaderCell: () => t('pppoe.columns.name'),
        renderCell: (s) => <CellText text={s.name} description={s.tracking?.phone} />
      }),
      createTableColumn<Subscriber>({
        columnId: 'connection',
        compare: (a, b) => Number(b.connected) - Number(a.connected),
        renderHeaderCell: () => t('pppoe.columns.connection'),
        renderCell: (s) => (
          <div>
            {s.connected === null || s.state === 'absent' ? (
              '—'
            ) : (
              <div className={s.connected ? styles.online : undefined}>
                {t(s.connected ? 'pppoe.connected' : 'pppoe.notConnected')}
              </div>
            )}
            {s.profile ? <div className={styles.secondary}>{s.profile}</div> : null}
          </div>
        )
      }),
      createTableColumn<Subscriber>({
        columnId: 'monthly',
        compare: (a, b) => (a.tracking?.monthly ?? -1) - (b.tracking?.monthly ?? -1),
        renderHeaderCell: () => t('pppoe.columns.monthly'),
        renderCell: (s) => (s.tracking ? priceText(s.tracking.monthly, router.currency) : '—')
      }),
      createTableColumn<Subscriber>({
        columnId: 'due',
        compare: (a, b) => (a.tracking?.dueOn ?? '9').localeCompare(b.tracking?.dueOn ?? '9'),
        renderHeaderCell: () => t('pppoe.columns.due'),
        renderCell: (s) => (s.tracking ? dateText(s.tracking.dueOn) : '—')
      }),
      createTableColumn<Subscriber>({
        columnId: 'state',
        compare: byState,
        renderHeaderCell: () => t('pppoe.columns.state'),
        renderCell: (s) => (
          <span className={s.state === 'late' ? styles.late : s.state === 'soon' ? styles.soon : undefined}>
            {s.state === 'late' || s.state === 'soon' ? dueText(s, today) : t(`pppoe.states.${s.state}`)}
          </span>
        )
      }),
      createTableColumn<Subscriber>({
        columnId: 'actions',
        renderHeaderCell: () => t('pppoe.columns.actions'),
        renderCell: (s) => (
          <div className={styles.actions}>
            {s.tracking && s.state !== 'absent' ? (
              <Tooltip content={t('pppoe.collect')} relationship="label">
                <Button
                  appearance="subtle"
                  data-guide="pppoe.pay"
                  data-guide-go="pppoe.pay"
                  icon={<MoneyHand20Regular />}
                  disabled={busy}
                  onClick={() => setOpen({ kind: 'pay', name: s.name })}
                />
              </Tooltip>
            ) : null}
            {s.id === null ? null : (
              <Tooltip content={t('pppoe.edit')} relationship="label">
                <Button
                  appearance="subtle"
                  icon={<Edit20Regular />}
                  disabled={blocked}
                  onClick={() => setOpen({ kind: 'subscriber', name: s.name })}
                />
              </Tooltip>
            )}
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <Tooltip content={t('shell.more')} relationship="label">
                  <Button data-guide-go="pppoe.more" appearance="subtle" icon={<MoreHorizontal20Regular />} />
                </Tooltip>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  {s.tracking ? (
                    <MenuItem
                      data-guide="pppoe.payments"
                      icon={<History20Regular />}
                      onClick={() => setOpen({ kind: 'payments', name: s.name })}
                    >
                      {t('pppoe.history')}
                    </MenuItem>
                  ) : null}
                  {s.id === null ? null : s.state === 'suspended' ? (
                    <MenuItem
                      data-guide="pppoe.suspend"
                      icon={<LockOpen20Regular />}
                      disabled={blocked}
                      onClick={() => setEnabled(s, true)}
                    >
                      {t('pppoe.resume')}
                    </MenuItem>
                  ) : (
                    <MenuItem
                      data-guide="pppoe.suspend"
                      icon={<Prohibited20Regular />}
                      disabled={blocked}
                      onClick={() => setEnabled(s, false)}
                    >
                      {t('pppoe.suspend')}
                    </MenuItem>
                  )}
                  <MenuItem icon={<Delete20Regular />} disabled={blocked} onClick={() => remove(s)}>
                    {t('pppoe.remove')}
                  </MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </div>
        )
      })
    ],
    [styles, router.currency, today, blocked, busy, setEnabled, remove]
  )

  const connectionColumns = useMemo<TableColumnDefinition<PppConnection>[]>(
    () => [
      createTableColumn<PppConnection>({
        columnId: 'name',
        compare: (a, b) => text(a.name, b.name),
        renderHeaderCell: () => t('pppoe.columns.name'),
        renderCell: (c) => <CellText text={c.name} />
      }),
      createTableColumn<PppConnection>({
        columnId: 'address',
        compare: (a, b) => byAddress(a.address, b.address),
        renderHeaderCell: () => t('pppoe.columns.address'),
        renderCell: (c) => c.address
      }),
      createTableColumn<PppConnection>({
        columnId: 'mac',
        compare: (a, b) => text(a.mac, b.mac),
        renderHeaderCell: () => t('pppoe.columns.mac'),
        renderCell: (c) => c.mac
      }),
      createTableColumn<PppConnection>({
        columnId: 'uptime',
        compare: (a, b) => a.uptime - b.uptime,
        renderHeaderCell: () => t('pppoe.columns.uptime'),
        renderCell: (c) => shortDuration(c.uptime)
      }),
      createTableColumn<PppConnection>({
        columnId: 'actions',
        renderHeaderCell: () => t('pppoe.columns.actions'),
        renderCell: (c) => (
          <Tooltip content={t('pppoe.disconnect')} relationship="label">
            <Button
              appearance="subtle"
              icon={<PlugDisconnected20Regular />}
              disabled={blocked}
              onClick={() => disconnect(c)}
            />
          </Tooltip>
        )
      })
    ],
    [blocked, disconnect]
  )

  const profileColumns = useMemo<TableColumnDefinition<PppProfile>[]>(
    () => [
      createTableColumn<PppProfile>({
        columnId: 'name',
        compare: (a, b) => text(a.name, b.name),
        renderHeaderCell: () => t('pppoe.columns.profile'),
        renderCell: (p) => (
          <CellText text={p.name} description={p.builtin ? t('pppoe.profile.builtin') : undefined} />
        )
      }),
      createTableColumn<PppProfile>({
        columnId: 'rate',
        compare: (a, b) => text(a.rateLimit, b.rateLimit),
        renderHeaderCell: () => t('pppoe.columns.rate'),
        renderCell: (p) => p.rateLimit || t('pppoe.profile.unlimited')
      }),
      createTableColumn<PppProfile>({
        columnId: 'local',
        compare: (a, b) => text(a.localAddress, b.localAddress),
        renderHeaderCell: () => t('pppoe.columns.local'),
        renderCell: (p) => p.localAddress || '—'
      }),
      createTableColumn<PppProfile>({
        columnId: 'remote',
        compare: (a, b) => text(a.remoteAddress, b.remoteAddress),
        renderHeaderCell: () => t('pppoe.columns.remote'),
        renderCell: (p) => p.remoteAddress || '—'
      }),
      createTableColumn<PppProfile>({
        columnId: 'actions',
        renderHeaderCell: () => t('pppoe.columns.actions'),
        renderCell: (p) => (
          <div className={styles.actions}>
            <Tooltip content={t('pppoe.edit')} relationship="label">
              <Button
                appearance="subtle"
                icon={<Edit20Regular />}
                disabled={blocked}
                onClick={() => setOpen({ kind: 'profile', profile: p })}
              />
            </Tooltip>
            {p.builtin ? null : (
              <Tooltip content={t('pppoe.remove')} relationship="label">
                <Button
                  appearance="subtle"
                  icon={<Delete20Regular />}
                  disabled={blocked}
                  onClick={() => removeProfile(p)}
                />
              </Tooltip>
            )}
          </div>
        )
      })
    ],
    [styles, blocked, removeProfile]
  )

  const rows = {
    subscribers: list ? filterSubscribers(list.subscribers, search, state).sort(byState) : [],
    connections: (connections.data ?? []).filter((c) => matchesSearch(search, [c.name, c.address, c.mac])),
    profiles: (profiles.data ?? []).filter((p) => matchesSearch(search, [p.name, p.remoteAddress]))
  }
  const counts = { subscribers: list?.subscribers, connections: connections.data, profiles: profiles.data }
  const label = (id: TabId): string =>
    counts[id] ? t('active.tabCount', { tab: t(`pppoe.tabs.${id}`), n: counts[id].length }) : t(`pppoe.tabs.${id}`)
  const named = open && 'name' in open && open.name !== null ? list?.subscribers.find((s) => s.name === open.name) : undefined
  const close = (): void => setOpen(null)
  const grid = { wide: WIDE, minWidth: 820 }

  return (
    <Page
      title={t('pppoe.title')}
      subtitle={t('profiles.subtitle', { router: router.name })}
      actions={<RefreshActions at={shown.updatedAt} online={online} onRefresh={refreshAll} />}
    >
      <RouterMessages
        router={router}
        status={status}
        error={shown.error}
        {...(tab === 'subscribers' ? { offline: t('pppoe.offline', { router: router.name }) } : {})}
      />
      {online && list?.server === false ? (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{t('pppoe.noServer')}</MessageBarBody>
        </MessageBar>
      ) : null}
      <div className={styles.bar}>
        <TabList className={styles.tabs} selectedValue={tab} onTabSelect={(_e, d) => setTab(d.value as TabId)}>
          <Tab value="subscribers" data-guide-go="pppoe.subscribers">{label('subscribers')}</Tab>
          <Tab value="connections" data-guide="pppoe.connections" data-guide-go="pppoe.connections">{label('connections')}</Tab>
          <Tab value="profiles" data-guide="pppoe.profiles" data-guide-go="pppoe.profiles">{label('profiles')}</Tab>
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
        {tab === 'subscribers' ? (
          <>
            <Dropdown
              className={styles.state}
              aria-label={t('pppoe.filter')}
              value={t(state === '' ? 'pppoe.allStates' : `pppoe.states.${state}`)}
              selectedOptions={[state]}
              onOptionSelect={(_e, d) => setState((d.optionValue ?? '') as SubscriberState | '')}
            >
              <Option value="">{t('pppoe.allStates')}</Option>
              {STATES.map((s) => (
                <Option key={s} value={s}>
                  {t(`pppoe.states.${s}`)}
                </Option>
              ))}
            </Dropdown>
            <Button
              data-guide="pppoe.add"
              data-guide-go="pppoe.add"
              appearance="primary"
              icon={<Add20Regular />}
              disabled={blocked || !list}
              onClick={() => setOpen({ kind: 'subscriber', name: null })}
            >
              {t('pppoe.add')}
            </Button>
          </>
        ) : null}
        {tab === 'profiles' ? (
          <Button
            appearance="primary"
            icon={<Add20Regular />}
            disabled={blocked}
            onClick={() => setOpen({ kind: 'profile', profile: null })}
          >
            {t('pppoe.addProfile')}
          </Button>
        ) : null}
      </div>
      {tab === 'subscribers' && list && list.received.count > 0 ? (
        <Body1 className={styles.secondary}>
          {t('pppoe.received', {
            month: periodText('month', today),
            amount: priceText(list.received.amount, router.currency),
            n: list.received.count
          })}
        </Body1>
      ) : null}
      {counts[tab] && rows[tab].length === 0 ? (
        <EmptyList text={t(counts[tab].length === 0 ? `pppoe.empty.${tab}` : 'active.noMatch')} />
      ) : null}
      {tab === 'subscribers' && rows.subscribers.length > 0 ? (
        <ListGrid key="subscribers" label={t('pppoe.tabs.subscribers')} items={rows.subscribers} columns={subscriberColumns} rowId={(s) => s.name} sortBy="state" stale={false} guide={SUBSCRIBER_GUIDE} {...grid} />
      ) : null}
      {tab === 'connections' && rows.connections.length > 0 ? (
        <ListGrid key="connections" label={t('pppoe.tabs.connections')} items={rows.connections} columns={connectionColumns} rowId={(c) => c.id} sortBy="name" stale={!online} {...grid} />
      ) : null}
      {tab === 'profiles' && rows.profiles.length > 0 ? (
        <ListGrid key="profiles" label={t('pppoe.tabs.profiles')} items={rows.profiles} columns={profileColumns} rowId={(p) => p.id} sortBy="name" stale={!online} {...grid} />
      ) : null}

      {open?.kind === 'subscriber' && list && (open.name === null || named) ? (
        <SubscriberDialog
          router={router}
          subscriber={named ?? null}
          today={today}
          onClose={close}
          onSaved={(name) => {
            close()
            toast(t('pppoe.done.update', { name }))
            void refreshAll()
          }}
        />
      ) : null}
      {open?.kind === 'pay' && list && named?.tracking ? (
        <PayDialog
          router={router}
          subscriber={named}
          list={list}
          onReload={refreshAll}
          onClose={close}
          onPaid={(warning) => {
            close()
            toast(t('pppoe.done.paid', { name: named.name }))
            if (warning) toast(warning, 'warning')
            void refreshAll()
          }}
        />
      ) : null}
      {open?.kind === 'payments' && named?.tracking ? (
        <PaymentsDialog
          subscriberId={named.tracking.id}
          subscriber={named}
          onClose={close}
          onCancelled={(message) => {
            toast(message)
            void refreshAll()
          }}
        />
      ) : null}
      {open?.kind === 'profile' ? (
        <PppProfileDialog
          routerId={routerId}
          profile={open.profile}
          onClose={close}
          onSaved={(name) => {
            close()
            toast(t('pppoe.done.profile', { name }))
            void refreshAll()
          }}
        />
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        title={pending?.title ?? ''}
        message={pending?.message ?? ''}
        confirmLabel={pending?.title ?? ''}
        onConfirm={async () => {
          await pending?.run()
          setPending(null)
        }}
        onCancel={() => setPending(null)}
      />
    </Page>
  )
}
