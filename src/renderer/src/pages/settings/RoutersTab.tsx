import {
  Badge,
  Body1,
  Button,
  createTableColumn,
  DataGrid,
  DataGridBody,
  DataGridCell,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridRow,
  makeStyles,
  TableCellLayout,
  Toast,
  Tooltip,
  ToastTitle,
  tokens,
  useToastController,
  type TableColumnDefinition
} from '@fluentui/react-components'
import { Add20Regular, Delete20Regular, Edit20Regular, Router24Regular } from '@fluentui/react-icons'
import { useMemo, useState } from 'react'
import type { ConnState, RouterStatus, RouterView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { StatusText } from '../../components/StatusText'
import { useRouters } from '../../hooks/useRouters'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { RouterDialog } from './RouterDialog'

const useStyles = makeStyles({
  // Tableau posé dans une carte, comme les listes de Paramètres.
  table: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusControl,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`
  },
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusControl,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  },
  address: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS
  },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS }
})

const STATE_ORDER: Record<ConnState, number> = {
  online: 0,
  connecting: 1,
  offline: 2
}

/** Ouvert : `null` = ajout, sinon le routeur à modifier. */
type Editing = { router: RouterView | null } | null

export function RoutersTab() {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const { routers, reload } = useRouters()
  const statuses = useRouterStatuses()
  const [editing, setEditing] = useState<Editing>(null)
  const [toDelete, setToDelete] = useState<RouterView | null>(null)

  const toast = (title: string, intent: 'success' | 'error'): void => {
    dispatchToast(
      <Toast>
        <ToastTitle>{title}</ToastTitle>
      </Toast>,
      { intent, timeout: intent === 'success' ? 2500 : 4000 }
    )
  }

  async function remove(router: RouterView): Promise<void> {
    const res = await api.routers.remove({ id: router.id })
    setToDelete(null)
    if (res.ok) toast(t('routers.removed'), 'success')
    else toast(errorMessage(res.code, res.detail), 'error')
    await reload()
  }

  const columns = useMemo<TableColumnDefinition<RouterView>[]>(() => {
    const stateOf = (r: RouterView): RouterStatus | undefined => statuses.get(r.id)
    return [
      createTableColumn<RouterView>({
        columnId: 'name',
        compare: (a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }),
        renderHeaderCell: () => t('routers.columns.name'),
        renderCell: (r) => <TableCellLayout truncate>{r.name}</TableCellLayout>
      }),
      createTableColumn<RouterView>({
        columnId: 'address',
        compare: (a, b) => a.host.localeCompare(b.host, 'fr', { numeric: true }) || a.port - b.port,
        renderHeaderCell: () => t('routers.columns.address'),
        renderCell: (r) => (
          <TableCellLayout>
            <span className={styles.address}>
              {`${r.host}:${r.port}`}
              {r.useTls ? (
                <Badge appearance="outline" size="small">
                  {t('routers.ssl')}
                </Badge>
              ) : null}
            </span>
          </TableCellLayout>
        )
      }),
      createTableColumn<RouterView>({
        columnId: 'username',
        compare: (a, b) => a.username.localeCompare(b.username, 'fr'),
        renderHeaderCell: () => t('routers.columns.username'),
        renderCell: (r) => <TableCellLayout truncate>{r.username}</TableCellLayout>
      }),
      createTableColumn<RouterView>({
        columnId: 'currency',
        compare: (a, b) => a.currency.localeCompare(b.currency, 'fr'),
        renderHeaderCell: () => t('routers.columns.currency'),
        renderCell: (r) => r.currency
      }),
      createTableColumn<RouterView>({
        columnId: 'state',
        compare: (a, b) =>
          STATE_ORDER[stateOf(a)?.state ?? 'connecting'] - STATE_ORDER[stateOf(b)?.state ?? 'connecting'],
        renderHeaderCell: () => t('routers.columns.state'),
        renderCell: (r) => <StatusText status={stateOf(r)} />
      }),
      createTableColumn<RouterView>({
        columnId: 'actions',
        renderHeaderCell: () => t('routers.columns.actions'),
        renderCell: (r) => (
          <div className={styles.actions}>
            <Tooltip content={t('routers.edit')} relationship="label">
              <Button appearance="subtle" icon={<Edit20Regular />} onClick={() => setEditing({ router: r })} />
            </Tooltip>
            <Tooltip content={t('routers.remove')} relationship="label">
              <Button appearance="subtle" icon={<Delete20Regular />} onClick={() => setToDelete(r)} />
            </Tooltip>
          </div>
        )
      })
    ]
  }, [statuses, styles.address, styles.actions])

  return (
    <>
      <SettingsGroup>
        <SettingsCard
          icon={<Router24Regular />}
          title={t('routers.listTitle')}
          description={t('routers.listDescription')}
          control={
            <Button appearance="primary" icon={<Add20Regular />} onClick={() => setEditing({ router: null })}>
              {t('routers.add')}
            </Button>
          }
        />
        {routers.length === 0 ? (
          <Body1 className={styles.empty}>{t('routers.empty')}</Body1>
        ) : (
          <div className={styles.table}>
            <DataGrid
              items={routers}
              columns={columns}
              sortable
              getRowId={(r: RouterView) => r.id}
              focusMode="composite"
              aria-label={t('routers.listTitle')}
            >
              <DataGridHeader>
                <DataGridRow>
                  {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
                </DataGridRow>
              </DataGridHeader>
              <DataGridBody<RouterView>>
                {({ item, rowId }) => (
                  <DataGridRow<RouterView> key={rowId}>
                    {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
                  </DataGridRow>
                )}
              </DataGridBody>
            </DataGrid>
          </div>
        )}
      </SettingsGroup>

      {editing ? (
        <RouterDialog
          router={editing.router}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            void reload()
          }}
        />
      ) : null}

      <ConfirmDialog
        open={toDelete !== null}
        title={t('routers.removeTitle')}
        message={t('routers.removeMessage', { name: toDelete?.name ?? '' })}
        confirmLabel={t('routers.remove')}
        onConfirm={() => (toDelete ? remove(toDelete) : undefined)}
        onCancel={() => setToDelete(null)}
      />
    </>
  )
}
