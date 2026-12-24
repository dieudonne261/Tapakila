import {
  Body1,
  Button,
  createTableColumn,
  Dropdown,
  makeStyles,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Option,
  SearchBox,
  Tab,
  TableCellLayout,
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
  ArrowClockwise20Regular,
  ArrowReset20Regular,
  Delete20Regular,
  LockOpen20Regular,
  PlugDisconnected20Regular,
  Prohibited20Regular
} from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ActiveClient, DisabledTicket, HotspotHost, RouterView } from '../../../../shared/api'
import { dataText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import type { Result } from '../../../../shared/result'
import { byTimeLeft, filterClients, matchesSearch, profilesOf, shortDuration, timeLeftText } from '../../active/active-list'
import { api } from '../../api'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ListGrid } from '../../components/ListGrid'
import { Page } from '../../components/Page'
import { useNow } from '../../hooks/useNow'
import { usePolling } from '../../hooks/usePolling'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import { lastSeenText } from '../../routers/router-form'
import type { Navigate } from '../../shell/routes'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'

const REFRESH_MS = 10_000
const WIDE = ['device', 'data']

const useStyles = makeStyles({
  bar: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacingHorizontalM },
  tabs: { marginLeft: '-10px', marginRight: 'auto' },
  search: { width: '240px' },
  profile: { minWidth: '180px' },
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  },
  refresh: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, color: win.textSecondary },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS }
})

type TabId = 'clients' | 'disabled' | 'hosts'
type Pending =
  | { kind: 'disable' | 'reset'; user: string }
  | { kind: 'host'; host: HotspotHost }

export function ActivePage(props: { onNavigate: Navigate }) {
  const styles = useStyles()
  const { router } = useSelectedRouter()
  if (router) return <RouterClients key={router.id} router={router} />
  return (
    <Page
      title={t('active.title')}
      actions={
        <Button
          appearance="primary"
          icon={<Add20Regular />}
          onClick={() => props.onNavigate({ page: 'settings', section: 'routers' })}
        >
          {t('routers.add')}
        </Button>
      }
    >
      <Body1 className={styles.empty}>{t('routers.empty')}</Body1>
    </Page>
  )
}

/** À part : seul ce texte change chaque seconde, pas les tableaux. */
function UpdatedAt({ at }: { at: string | null }) {
  const now = useNow(1000)
  return at ? <Body1>{t('active.updated', { when: lastSeenText(at, now) })}</Body1> : null
}

const text = (a: string, b: string): number => a.localeCompare(b, 'fr', { numeric: true })

function RouterClients({ router }: { router: RouterView }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const routerId = router.id
  const status = useRouterStatuses().get(routerId)
  const online = status?.state === 'online'
  const [tab, setTab] = useState<TabId>('clients')
  const [search, setSearch] = useState('')
  const [profile, setProfile] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [cutting, setCutting] = useState<string | null>(null)

  const live = (id: TabId) => ({ enabled: online, live: tab === id, intervalMs: REFRESH_MS })
  const clients = usePolling(useCallback(() => api.active.list({ routerId }), [routerId]), live('clients'))
  const disabled = usePolling(useCallback(() => api.active.disabled({ routerId }), [routerId]), live('disabled'))
  const hosts = usePolling(useCallback(() => api.active.hosts({ routerId }), [routerId]), live('hosts'))
  const shown = { clients, disabled, hosts }[tab]

  const [refreshClients, refreshDisabled, refreshHosts] = [clients.refresh, disabled.refresh, hosts.refresh]
  const refreshAll = useCallback(
    () => Promise.all([refreshClients(), refreshDisabled(), refreshHosts()]),
    [refreshClients, refreshDisabled, refreshHosts]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'F5' || e.ctrlKey || e.altKey || e.shiftKey) return
      e.preventDefault()
      void refreshAll()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [refreshAll])

  /** Résultat d'une action, puis listes relues : après une erreur aussi, l'écran montre l'état réel. */
  const finish = useCallback(
    async (res: Result<void>, success: string): Promise<void> => {
      dispatchToast(
        <Toast>
          <ToastTitle>{res.ok ? success : errorMessage(res.code, res.detail)}</ToastTitle>
        </Toast>,
        { intent: res.ok ? 'success' : 'error', timeout: res.ok ? 3000 : 6000 }
      )
      await refreshAll()
    },
    [dispatchToast, refreshAll]
  )

  const disconnect = useCallback(
    async (c: ActiveClient): Promise<void> => {
      setCutting(c.id)
      const res = await api.active.disconnect({ routerId, id: c.id, user: c.user })
      await finish(res, t('active.disconnected', { user: c.user }))
      setCutting(null)
    },
    [routerId, finish]
  )

  const enable = useCallback(
    async (user: string): Promise<void> => {
      setCutting(user)
      const res = await api.active.ticket({ routerId, user, action: 'enable' })
      await finish(res, t('active.enabled', { user }))
      setCutting(null)
    },
    [routerId, finish]
  )

  async function confirm(action: Pending): Promise<void> {
    if (action.kind === 'host') {
      const { id, mac } = action.host
      const res = await api.active.removeHost({ routerId, id, mac })
      setPending(null)
      await finish(res, t('active.hostRemoved', { mac }))
      return
    }
    const res = await api.active.ticket({ routerId, user: action.user, action: action.kind })
    setPending(null)
    await finish(res, t(action.kind === 'disable' ? 'active.disabledDone' : 'active.resetDone', { user: action.user }))
  }

  const clientColumns = useMemo<TableColumnDefinition<ActiveClient>[]>(
    () => [
      createTableColumn<ActiveClient>({
        columnId: 'user',
        compare: (a, b) => text(a.user, b.user),
        renderHeaderCell: () => t('active.columns.user'),
        renderCell: (c) => <TableCellLayout truncate>{c.user}</TableCellLayout>
      }),
      createTableColumn<ActiveClient>({
        columnId: 'profile',
        compare: (a, b) => text(a.profile ?? '', b.profile ?? ''),
        renderHeaderCell: () => t('active.columns.profile'),
        renderCell: (c) => <TableCellLayout truncate>{c.profile ?? t('active.noTicket')}</TableCellLayout>
      }),
      createTableColumn<ActiveClient>({
        columnId: 'device',
        compare: (a, b) => text(a.address, b.address),
        renderHeaderCell: () => t('active.columns.device'),
        renderCell: (c) => (
          <div>
            <div>{c.address}</div>
            <div>{c.mac}</div>
          </div>
        )
      }),
      createTableColumn<ActiveClient>({
        columnId: 'uptime',
        compare: (a, b) => a.uptime - b.uptime,
        renderHeaderCell: () => t('active.columns.uptime'),
        renderCell: (c) => shortDuration(c.uptime)
      }),
      createTableColumn<ActiveClient>({
        columnId: 'data',
        compare: (a, b) => a.received + a.sent - (b.received + b.sent),
        renderHeaderCell: () => t('active.columns.data'),
        renderCell: (c) => (
          <div>
            <div>{t('active.received', { data: dataText(c.received) })}</div>
            <div>{t('active.sent', { data: dataText(c.sent) })}</div>
          </div>
        )
      }),
      createTableColumn<ActiveClient>({
        columnId: 'timeLeft',
        compare: byTimeLeft,
        renderHeaderCell: () => t('active.columns.timeLeft'),
        renderCell: (c) => timeLeftText(c.timeLeft)
      }),
      createTableColumn<ActiveClient>({
        columnId: 'actions',
        renderHeaderCell: () => t('active.columns.actions'),
        renderCell: (c) => (
          <div className={styles.actions}>
            <Tooltip content={t('active.disconnect')} relationship="label">
              <Button
                appearance="subtle"
                icon={<PlugDisconnected20Regular />}
                disabled={!online || cutting !== null}
                onClick={() => void disconnect(c)}
              />
            </Tooltip>
            {c.profile === null ? null : (
              <>
                <Tooltip content={t('active.disable')} relationship="label">
                  <Button
                    appearance="subtle"
                    icon={<Prohibited20Regular />}
                    disabled={!online}
                    onClick={() => setPending({ kind: 'disable', user: c.user })}
                  />
                </Tooltip>
                <Tooltip content={t('active.reset')} relationship="label">
                  <Button
                    appearance="subtle"
                    icon={<ArrowReset20Regular />}
                    disabled={!online}
                    onClick={() => setPending({ kind: 'reset', user: c.user })}
                  />
                </Tooltip>
              </>
            )}
          </div>
        )
      })
    ],
    [online, cutting, disconnect, styles]
  )

  const disabledColumns = useMemo<TableColumnDefinition<DisabledTicket>[]>(
    () => [
      createTableColumn<DisabledTicket>({
        columnId: 'user',
        compare: (a, b) => text(a.user, b.user),
        renderHeaderCell: () => t('active.columns.user'),
        renderCell: (d) => d.user
      }),
      createTableColumn<DisabledTicket>({
        columnId: 'profile',
        compare: (a, b) => text(a.profile, b.profile),
        renderHeaderCell: () => t('active.columns.profile'),
        renderCell: (d) => d.profile
      }),
      createTableColumn<DisabledTicket>({
        columnId: 'timeLeft',
        compare: byTimeLeft,
        renderHeaderCell: () => t('active.columns.timeLeft'),
        renderCell: (d) => timeLeftText(d.timeLeft)
      }),
      createTableColumn<DisabledTicket>({
        columnId: 'actions',
        renderHeaderCell: () => t('active.columns.actions'),
        renderCell: (d) => (
          <Button
            icon={<LockOpen20Regular />}
            disabled={!online || cutting !== null}
            onClick={() => void enable(d.user)}
          >
            {t('active.enable')}
          </Button>
        )
      })
    ],
    [online, cutting, enable]
  )

  const hostColumns = useMemo<TableColumnDefinition<HotspotHost>[]>(
    () => [
      createTableColumn<HotspotHost>({
        columnId: 'mac',
        compare: (a, b) => text(a.mac, b.mac),
        renderHeaderCell: () => t('active.columns.mac'),
        renderCell: (h) => h.mac
      }),
      createTableColumn<HotspotHost>({
        columnId: 'address',
        compare: (a, b) => text(a.address, b.address),
        renderHeaderCell: () => t('active.columns.address'),
        renderCell: (h) => h.address
      }),
      createTableColumn<HotspotHost>({
        columnId: 'state',
        compare: (a, b) => text(t(`active.hostState.${a.state}`), t(`active.hostState.${b.state}`)),
        renderHeaderCell: () => t('active.columns.state'),
        renderCell: (h) => t(`active.hostState.${h.state}`)
      }),
      createTableColumn<HotspotHost>({
        columnId: 'actions',
        renderHeaderCell: () => t('active.columns.actions'),
        renderCell: (h) => (
          <Tooltip content={t('active.removeHost')} relationship="label">
            <Button
              appearance="subtle"
              icon={<Delete20Regular />}
              disabled={!online}
              onClick={() => setPending({ kind: 'host', host: h })}
            />
          </Tooltip>
        )
      })
    ],
    [online]
  )

  const profiles = profilesOf(clients.data ?? [])
  // Dernier client de ce profil parti : le filtre reste proposé, pour pouvoir l'enlever.
  const choices = profile === '' || profiles.includes(profile) ? profiles : [...profiles, profile]
  const clientRows = clients.data && filterClients(clients.data, search, profile)
  const disabledRows = disabled.data?.filter((d) => matchesSearch(search, [d.user, d.profile])) ?? null
  const hostRows = hosts.data?.filter((h) => matchesSearch(search, [h.mac, h.address])) ?? null
  const rows = { clients: clientRows, disabled: disabledRows, hosts: hostRows }[tab]
  const label = (id: TabId, data: readonly unknown[] | null): string =>
    data ? t('active.tabCount', { tab: t(`active.tabs.${id}`), n: data.length }) : t(`active.tabs.${id}`)

  const dialog =
    pending?.kind === 'host'
      ? {
          title: t('active.removeHost'),
          message: t(pending.host.state === 'connected' ? 'active.removeHostConnected' : 'active.removeHostMessage', {
            mac: pending.host.mac
          }),
          confirm: t('active.removeHost')
        }
      : pending?.kind === 'reset'
        ? { title: t('active.resetTitle'), message: t('active.resetMessage', { user: pending.user }), confirm: t('active.reset') }
        : {
            title: t('active.disableTitle'),
            message: t('active.disableMessage', { user: pending?.user ?? '' }),
            confirm: t('active.disable')
          }

  return (
    <Page
      title={t('active.title')}
      subtitle={t('profiles.subtitle', { router: router.name })}
      actions={
        <div className={styles.refresh}>
          <UpdatedAt at={shown.updatedAt} />
          <Button
            icon={<ArrowClockwise20Regular />}
            title={t('active.refreshShortcut')}
            disabled={!online}
            onClick={() => void refreshAll()}
          >
            {t('active.refresh')}
          </Button>
        </div>
      }
    >
      {status && !online ? (
        <MessageBar intent="warning">
          <MessageBarBody>
            {t(status.state === 'connecting' ? 'profiles.connecting' : 'active.offline', { router: router.name })}
          </MessageBarBody>
          {status.state === 'offline' ? (
            <MessageBarActions>
              <Button size="medium" onClick={() => void api.routers.reconnect({ id: routerId })}>
                {t('routers.reconnect')}
              </Button>
            </MessageBarActions>
          ) : null}
        </MessageBar>
      ) : null}
      {online && shown.error ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{shown.error}</MessageBarBody>
        </MessageBar>
      ) : null}
      <div className={styles.bar}>
        <TabList className={styles.tabs} selectedValue={tab} onTabSelect={(_e, d) => setTab(d.value as TabId)}>
          <Tab value="clients">{label('clients', clients.data)}</Tab>
          <Tab value="disabled">{label('disabled', disabled.data)}</Tab>
          <Tab value="hosts">{label('hosts', hosts.data)}</Tab>
        </TabList>
        <SearchBox
          className={styles.search}
          aria-label={t('active.search')}
          placeholder={t('active.search')}
          value={search}
          maxLength={60}
          onChange={(_e, d) => setSearch(d.value)}
        />
        {tab === 'clients' ? (
          <Dropdown
            className={styles.profile}
            aria-label={t('active.filter')}
            value={profile === '' ? t('active.allProfiles') : profile}
            selectedOptions={[profile]}
            onOptionSelect={(_e, d) => setProfile(d.optionValue ?? '')}
          >
            <Option value="">{t('active.allProfiles')}</Option>
            {choices.map((name) => (
              <Option key={name} value={name}>
                {name}
              </Option>
            ))}
          </Dropdown>
        ) : null}
      </div>
      {rows?.length === 0 ? (
        <Body1 className={styles.empty}>
          {t(shown.data?.length === 0 ? `active.empty.${tab}` : 'active.noMatch')}
        </Body1>
      ) : null}
      {tab === 'clients' && clientRows && clientRows.length > 0 ? (
        <ListGrid
          key="clients"
          label={t('active.tabs.clients')}
          items={clientRows}
          columns={clientColumns}
          rowId={(c) => c.id}
          sortBy="user"
          wide={WIDE}
          minWidth={860}
          stale={!online}
        />
      ) : null}
      {tab === 'disabled' && disabledRows && disabledRows.length > 0 ? (
        <ListGrid
          key="disabled"
          label={t('active.tabs.disabled')}
          items={disabledRows}
          columns={disabledColumns}
          rowId={(d) => d.user}
          sortBy="user"
          stale={!online}
        />
      ) : null}
      {tab === 'hosts' && hostRows && hostRows.length > 0 ? (
        <ListGrid
          key="hosts"
          label={t('active.tabs.hosts')}
          items={hostRows}
          columns={hostColumns}
          rowId={(h) => h.id}
          sortBy="address"
          stale={!online}
        />
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirm}
        onConfirm={() => (pending ? confirm(pending) : undefined)}
        onCancel={() => setPending(null)}
      />
    </Page>
  )
}
