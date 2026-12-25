import {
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
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Spinner,
  TableCellLayout,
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
  Copy20Regular,
  Delete20Regular,
  Edit20Regular,
  Warning20Regular
} from '@fluentui/react-icons'
import { useEffect, useMemo, useState } from 'react'
import type { ProfileView } from '../../../../shared/api'
import { durationSeconds } from '../../../../shared/duration'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { CellText } from '../../components/CellText'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Page } from '../../components/Page'
import { useProfiles } from '../../hooks/useProfiles'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import { priceText, validityText } from '../../../../shared/format'
import type { Navigate } from '../../shell/routes'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { CopyProfileDialog } from './CopyProfileDialog'
import { ProfileDialog } from './ProfileDialog'

const useStyles = makeStyles({
  table: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`
  },
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS },
  // Colonne au texte le plus long : lisible en entier dès 1280 px de large.
  wide: { flexGrow: 2 },
  warning: { color: tokens.colorPaletteDarkOrangeForeground1, flexShrink: 0 }
})

type Open = { kind: 'edit'; profile: ProfileView | null } | { kind: 'copy' | 'delete'; profile: ProfileView } | null

const text = (a: string, b: string): number => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })

/** Profils et tarifs du routeur choisi dans la barre de titre. */
export function ProfilesPage(props: { onNavigate: Navigate }) {
  const { routers, router } = useSelectedRouter()
  // Autre routeur : page neuve, pour ne jamais enregistrer un dialogue resté ouvert sur le mauvais routeur.
  return <RouterProfiles key={router?.id ?? 0} routers={routers} router={router} onNavigate={props.onNavigate} />
}

function RouterProfiles({
  routers,
  router,
  onNavigate
}: Pick<ReturnType<typeof useSelectedRouter>, 'routers' | 'router'> & { onNavigate: Navigate }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const status = useRouterStatuses().get(router?.id ?? 0)
  const online = status?.state === 'online'
  const { profiles, error, loading, reload } = useProfiles(router?.id ?? null, online)
  const [open, setOpen] = useState<Open>(null)
  const currency = router?.currency ?? ''

  // F5 : actualiser.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'F5') return
      e.preventDefault()
      void reload()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reload])

  const toast = (title: string, intent: 'success' | 'error'): void => {
    dispatchToast(
      <Toast>
        <ToastTitle>{title}</ToastTitle>
      </Toast>,
      { intent, timeout: intent === 'success' ? 2500 : 6000 }
    )
  }

  async function remove(profile: ProfileView): Promise<void> {
    if (!router) return
    const res = await api.profiles.remove({ routerId: router.id, id: profile.id })
    setOpen(null)
    if (res.ok) toast(t('profiles.removed'), 'success')
    else toast(errorMessage(res.code, res.detail), 'error')
    await reload()
  }

  const columns = useMemo<TableColumnDefinition<ProfileView>[]>(
    () => [
      createTableColumn<ProfileView>({
        columnId: 'name',
        compare: (a, b) => text(a.name, b.name),
        renderHeaderCell: () => t('profiles.columns.name'),
        renderCell: (p) => <CellText text={p.name} />
      }),
      createTableColumn<ProfileView>({
        columnId: 'rate',
        compare: (a, b) => text(a.rateLimit, b.rateLimit),
        renderHeaderCell: () => t('profiles.columns.rate'),
        renderCell: (p) => <CellText text={p.rateLimit || t('profiles.unlimited')} />
      }),
      createTableColumn<ProfileView>({
        columnId: 'shared',
        compare: (a, b) => (a.sharedUsers ?? Infinity) - (b.sharedUsers ?? Infinity) || 0,
        renderHeaderCell: () => t('profiles.columns.shared'),
        renderCell: (p) => p.sharedUsers ?? t('profiles.unlimited')
      }),
      createTableColumn<ProfileView>({
        columnId: 'validity',
        compare: (a, b) => (durationSeconds(a.validity) ?? 0) - (durationSeconds(b.validity) ?? 0),
        renderHeaderCell: () => t('profiles.columns.validity'),
        renderCell: (p) => validityText(p.validity)
      }),
      createTableColumn<ProfileView>({
        columnId: 'price',
        compare: (a, b) => (a.price ?? -1) - (b.price ?? -1),
        renderHeaderCell: () => t('profiles.columns.price'),
        renderCell: (p) => priceText(p.price, currency)
      }),
      createTableColumn<ProfileView>({
        columnId: 'expire',
        compare: (a, b) => text(t(`profiles.expireShort.${a.expire}`), t(`profiles.expireShort.${b.expire}`)),
        renderHeaderCell: () => t('profiles.columns.expire'),
        renderCell: (p) =>
          p.expire !== 'none' && !p.monitored ? (
            <Tooltip content={t('profiles.inactiveHint')} relationship="description">
              <TableCellLayout data-guide="profiles.inactive" tabIndex={0} media={<Warning20Regular className={styles.warning} />}>
                {t('profiles.inactive')}
              </TableCellLayout>
            </Tooltip>
          ) : (
            <CellText text={t(`profiles.expireShort.${p.expire}`)} />
          )
      }),
      createTableColumn<ProfileView>({
        columnId: 'actions',
        renderHeaderCell: () => t('profiles.columns.actions'),
        renderCell: (p) => (
          <div className={styles.actions}>
            <Tooltip content={t('profiles.edit')} relationship="label">
              <Button
                appearance="subtle"
                data-guide="profiles.edit"
                icon={<Edit20Regular />}
                onClick={() => setOpen({ kind: 'edit', profile: p })}
              />
            </Tooltip>
            <Tooltip content={t('profiles.copy.menu')} relationship="label">
              <Button
                appearance="subtle"
                data-guide="profiles.copy"
                icon={<Copy20Regular />}
                onClick={() => setOpen({ kind: 'copy', profile: p })}
              />
            </Tooltip>
            <Tooltip content={t(p.isDefault ? 'profiles.defaultLocked' : 'profiles.remove')} relationship="label">
              <Button
                appearance="subtle"
                data-guide="profiles.remove"
                icon={<Delete20Regular />}
                disabledFocusable={p.isDefault}
                onClick={() => setOpen({ kind: 'delete', profile: p })}
              />
            </Tooltip>
          </div>
        )
      })
    ],
    [currency, styles.actions, styles.warning]
  )

  if (!router) {
    return (
      <Page
        title={t('profiles.title')}
        actions={
          <Button
            appearance="primary"
            icon={<Add20Regular />}
            onClick={() => onNavigate({ page: 'settings', section: 'routers' })}
          >
            {t('routers.add')}
          </Button>
        }
      >
        <Body1 className={styles.empty}>{t('routers.empty')}</Body1>
      </Page>
    )
  }

  return (
    <Page
      title={t('profiles.title')}
      subtitle={t('profiles.subtitle', { router: router.name })}
      actions={
        <>
          <Button
            icon={<ArrowClockwise20Regular />}
            title={t('profiles.refreshShortcut')}
            disabled={!online || loading}
            onClick={() => void reload()}
          >
            {t('profiles.refresh')}
          </Button>
          <Button
            data-guide="profiles.add"
            data-guide-go="profiles.add"
            appearance="primary"
            icon={<Add20Regular />}
            disabled={!online}
            onClick={() => setOpen({ kind: 'edit', profile: null })}
          >
            {t('profiles.add')}
          </Button>
        </>
      }
    >
      {status && !online ? (
        <MessageBar intent="warning">
          <MessageBarBody>
            {t(status.state === 'connecting' ? 'profiles.connecting' : 'profiles.offline', { router: router.name })}
          </MessageBarBody>
          {status.state === 'offline' ? (
            <MessageBarActions>
              <Button size="medium" onClick={() => void api.routers.reconnect({ id: router.id })}>{t('routers.reconnect')}</Button>
            </MessageBarActions>
          ) : null}
        </MessageBar>
      ) : null}
      {online && error ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      ) : null}
      {online && loading && !profiles ? <Spinner label={t('profiles.loading')} /> : null}
      {online && profiles ? (
        <div className={styles.table}>
          <DataGrid
            items={profiles}
            columns={columns}
            sortable
            getRowId={(p: ProfileView) => p.id}
            focusMode="composite"
            aria-label={t('profiles.title')}
          >
            <DataGridHeader>
              <DataGridRow>
                {({ renderHeaderCell, columnId }) => (
                  <DataGridHeaderCell className={columnId === 'expire' ? styles.wide : undefined}>
                    {renderHeaderCell()}
                  </DataGridHeaderCell>
                )}
              </DataGridRow>
            </DataGridHeader>
            <DataGridBody<ProfileView>>
              {({ item, rowId }) => (
                <DataGridRow<ProfileView> key={rowId}>
                  {({ renderCell, columnId }) => (
                    <DataGridCell className={columnId === 'expire' ? styles.wide : undefined}>
                      {renderCell(item)}
                    </DataGridCell>
                  )}
                </DataGridRow>
              )}
            </DataGridBody>
          </DataGrid>
        </div>
      ) : null}

      {open?.kind === 'edit' ? (
        <ProfileDialog
          router={router}
          profile={open.profile}
          onClose={() => {
            setOpen(null)
            // Un enregistrement refusé a pu changer une partie du profil : montrer l'état réel.
            void reload()
          }}
          onSaved={() => {
            setOpen(null)
            toast(t('profiles.saved'), 'success')
            void reload()
          }}
        />
      ) : null}
      {open?.kind === 'copy' ? (
        <CopyProfileDialog router={router} routers={routers} profile={open.profile} onClose={() => setOpen(null)} />
      ) : null}
      <ConfirmDialog
        open={open?.kind === 'delete'}
        title={t('profiles.removeTitle')}
        message={t('profiles.removeMessage', { name: open?.profile?.name ?? '', router: router.name })}
        confirmLabel={t('profiles.remove')}
        onConfirm={() => (open?.kind === 'delete' ? remove(open.profile) : undefined)}
        onCancel={() => setOpen(null)}
      />
    </Page>
  )
}
