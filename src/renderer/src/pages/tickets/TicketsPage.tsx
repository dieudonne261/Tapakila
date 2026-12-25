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
  ProgressBar,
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
  ArrowSync20Regular,
  CheckmarkCircle20Regular,
  Delete20Regular,
  Eye20Regular,
  Print20Regular,
  Warning20Regular
} from '@fluentui/react-icons'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BatchView, RouterView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import type { Result } from '../../../../shared/result'
import { api } from '../../api'
import { CellText } from '../../components/CellText'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Page } from '../../components/Page'
import { useBatches } from '../../hooks/useBatches'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import { priceText } from '../../../../shared/format'
import type { Navigate, Route } from '../../shell/routes'
import { batchState, isPrintable } from '../../tickets/ticket-form'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { BatchDialog } from './BatchDialog'
import { GenerateDialog } from './GenerateDialog'
import { PrintDialog } from './PrintDialog'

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
  wide: { flexGrow: 2 },
  // Quatre boutons au plus.
  actionsCell: { minWidth: '160px' },
  progress: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, width: '100%' },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS },
  ok: { color: tokens.colorPaletteGreenForeground1, flexShrink: 0 },
  warning: { color: tokens.colorPaletteDarkOrangeForeground1, flexShrink: 0 }
})

const dateText = (iso: string): string =>
  new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

export function TicketsPage(props: { route: Route; onNavigate: Navigate }) {
  const { router } = useSelectedRouter()
  // Autre routeur : page neuve, aucun dialogue ne reste ouvert sur l'ancien.
  return <RouterTickets key={router?.id ?? 0} router={router} {...props} />
}

function RouterTickets({
  router,
  route,
  onNavigate
}: {
  router: RouterView | undefined
  route: Route
  onNavigate: Navigate
}) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const status = useRouterStatuses().get(router?.id ?? 0)
  const online = status?.state === 'online'
  const { batches, error } = useBatches(router?.id ?? null)
  const [generating, setGenerating] = useState(false)
  const [viewing, setViewing] = useState<number | null>(null)
  const [printing, setPrinting] = useState<number | null>(null)
  const [cancelling, setCancelling] = useState<BatchView | null>(null)
  const busy = batches?.some((b) => b.activity !== null) ?? false

  const toast = (title: string, intent: 'success' | 'error'): void => {
    dispatchToast(
      <Toast>
        <ToastTitle>{title}</ToastTitle>
      </Toast>,
      { intent, timeout: intent === 'success' ? 3000 : 6000 }
    )
  }

  // Ctrl+G et Ctrl+P depuis n'importe quelle page. La demande est effacée aussitôt : revenir ici ne rouvre rien.
  useEffect(() => {
    if (route.open === 'generate') {
      if (!status) return
      if (online && !busy) setGenerating(true)
    } else if (route.open === 'print') {
      if (router && !batches) return
      const latest = batches?.find(isPrintable)
      if (latest) setPrinting(latest.id)
      else toast(t('print.none'), 'error')
    } else return
    onNavigate({ page: 'tickets' })
  })

  // Fin d'un envoi suivi à l'écran.
  const sending = useRef(new Set<number>())
  useEffect(() => {
    for (const b of batches ?? []) {
      if (b.activity === 'sending') sending.current.add(b.id)
      else if (sending.current.delete(b.id) && b.cancelledAt === null && b.activity === null) {
        if (b.created === b.quantity) toast(t('tickets.done', { n: b.quantity, profile: b.profile }), 'success')
        else {
          const reason = b.lastError ? errorMessage(b.lastError.code, b.lastError.detail) : ''
          toast(t('tickets.interrupted', { created: b.created, total: b.quantity, reason }), 'error')
        }
      }
    }
  })

  const report = (res: Result<BatchView>, success?: string): void => {
    if (!res.ok) toast(errorMessage(res.code, res.detail), 'error')
    else if (success) toast(success, 'success')
  }

  async function cancel(batch: BatchView): Promise<void> {
    const res = await api.tickets.cancel({ id: batch.id })
    setCancelling(null)
    report(res, res.ok ? t('tickets.cancelled', { n: res.value.cancelled }) : undefined)
  }

  const columns = useMemo<TableColumnDefinition<BatchView>[]>(
    () => [
      createTableColumn<BatchView>({
        columnId: 'date',
        compare: (a, b) => a.id - b.id,
        renderHeaderCell: () => t('tickets.columns.date'),
        renderCell: (b) => dateText(b.createdAt)
      }),
      createTableColumn<BatchView>({
        columnId: 'profile',
        compare: (a, b) => a.profile.localeCompare(b.profile, 'fr', { numeric: true }),
        renderHeaderCell: () => t('tickets.columns.profile'),
        renderCell: (b) => <CellText text={b.profile} />
      }),
      createTableColumn<BatchView>({
        columnId: 'note',
        compare: (a, b) => a.note.localeCompare(b.note, 'fr'),
        renderHeaderCell: () => t('tickets.columns.note'),
        renderCell: (b) => <CellText text={b.note || t('profiles.none')} />
      }),
      createTableColumn<BatchView>({
        columnId: 'quantity',
        compare: (a, b) => a.quantity - b.quantity,
        renderHeaderCell: () => t('tickets.columns.quantity'),
        renderCell: (b) => b.quantity
      }),
      createTableColumn<BatchView>({
        columnId: 'price',
        compare: (a, b) => a.price - b.price,
        renderHeaderCell: () => t('tickets.columns.price'),
        renderCell: (b) => priceText(b.price, b.currency)
      }),
      createTableColumn<BatchView>({
        columnId: 'state',
        compare: (a, b) => batchState(a).text.localeCompare(batchState(b).text, 'fr'),
        renderHeaderCell: () => t('tickets.columns.state'),
        renderCell: (b) => {
          const { state, text } = batchState(b)
          if (state === 'sending' || state === 'cancelling') {
            return (
              <div className={styles.progress}>
                {text}
                <ProgressBar
                  aria-label={text}
                  value={state === 'sending' ? b.created / b.quantity : b.cancelled / b.quantity}
                />
              </div>
            )
          }
          const media =
            state === 'ready' ? (
              <CheckmarkCircle20Regular className={styles.ok} />
            ) : state === 'incomplete' ? (
              <Warning20Regular className={styles.warning} />
            ) : undefined
          return <TableCellLayout media={media}>{text}</TableCellLayout>
        }
      }),
      createTableColumn<BatchView>({
        columnId: 'actions',
        renderHeaderCell: () => t('tickets.columns.actions'),
        renderCell: (b) => {
          const { state } = batchState(b)
          return (
            <div className={styles.actions}>
              <Tooltip content={t('tickets.view')} relationship="label">
                <Button
                  data-guide="tickets.view"
                  appearance="subtle"
                  icon={<Eye20Regular />}
                  onClick={() => setViewing(b.id)}
                />
              </Tooltip>
              {isPrintable(b) ? (
                <Tooltip content={t('print.action')} relationship="label">
                  <Button
                    data-guide="tickets.print"
                    data-guide-go="tickets.print"
                    appearance="subtle"
                    icon={<Print20Regular />}
                    onClick={() => setPrinting(b.id)}
                  />
                </Tooltip>
              ) : null}
              {state === 'cancelled' || state === 'cancelling' ? null : (
                <Tooltip content={t('tickets.cancel')} relationship="label">
                  <Button
                    data-guide="tickets.cancel"
                    appearance="subtle"
                    icon={<Delete20Regular />}
                    disabled={!online}
                    onClick={() => setCancelling(b)}
                  />
                </Tooltip>
              )}
              {state === 'incomplete' ? (
                <Tooltip content={t('tickets.resume')} relationship="label">
                  <Button
                    data-guide="tickets.resume"
                    appearance="subtle"
                    icon={<ArrowSync20Regular />}
                    disabled={!online || busy}
                    onClick={() => void api.tickets.resume({ id: b.id }).then((res) => report(res))}
                  />
                </Tooltip>
              ) : null}
            </div>
          )
        }
      })
    ],
    [online, busy, styles]
  )

  if (!router) {
    return (
      <Page
        title={t('tickets.title')}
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

  const guideFor = (id: unknown) => (id === 'state' ? 'tickets.state' : undefined)
  const wideClass = (id: unknown) => (id === 'state' ? styles.wide : id === 'actions' ? styles.actionsCell : undefined)
  const printed = batches?.find((b) => b.id === printing)
  const viewed = batches?.find((b) => b.id === viewing)
  return (
    <Page
      title={t('tickets.title')}
      subtitle={t('profiles.subtitle', { router: router.name })}
      actions={
        <Button
          appearance="primary"
          icon={<Add20Regular />}
          data-guide="tickets.generate"
          data-guide-go="tickets.generate"
          title={t('tickets.generateShortcut')}
          disabled={!online || busy}
          onClick={() => setGenerating(true)}
        >
          {t('tickets.generate')}
        </Button>
      }
    >
      {status && !online ? (
        <MessageBar intent="warning">
          <MessageBarBody>
            {t(status.state === 'connecting' ? 'profiles.connecting' : 'tickets.offline', { router: router.name })}
          </MessageBarBody>
          {status.state === 'offline' ? (
            <MessageBarActions>
              <Button size="medium" onClick={() => void api.routers.reconnect({ id: router.id })}>
                {t('routers.reconnect')}
              </Button>
            </MessageBarActions>
          ) : null}
        </MessageBar>
      ) : null}
      {error ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      ) : null}
      {batches?.length === 0 ? <Body1 className={styles.empty}>{t('tickets.empty')}</Body1> : null}
      {batches && batches.length > 0 ? (
        <div className={styles.table}>
          <DataGrid
            items={batches}
            columns={columns}
            sortable
            getRowId={(b: BatchView) => b.id}
            focusMode="composite"
            aria-label={t('tickets.title')}
          >
            <DataGridHeader>
              <DataGridRow>
                {({ renderHeaderCell, columnId }) => (
                  <DataGridHeaderCell className={wideClass(columnId)} data-guide={guideFor(columnId)}>
                    {renderHeaderCell()}
                  </DataGridHeaderCell>
                )}
              </DataGridRow>
            </DataGridHeader>
            <DataGridBody<BatchView>>
              {({ item, rowId }) => (
                <DataGridRow<BatchView> key={rowId}>
                  {({ renderCell, columnId }) => (
                    <DataGridCell className={wideClass(columnId)} data-guide={guideFor(columnId)}>
                      {renderCell(item)}
                    </DataGridCell>
                  )}
                </DataGridRow>
              )}
            </DataGridBody>
          </DataGrid>
        </div>
      ) : null}

      {generating ? (
        <GenerateDialog
          router={router}
          onClose={() => setGenerating(false)}
          onStarted={() => setGenerating(false)}
          onOpenProfiles={() => onNavigate({ page: 'profiles' })}
        />
      ) : null}
      {printed ? (
        <PrintDialog
          batch={printed}
          onClose={() => setPrinting(null)}
          onDone={(message) => toast(message, 'success')}
          onOpenSettings={() => onNavigate({ page: 'settings', section: 'tickets' })}
        />
      ) : null}
      {viewed ? <BatchDialog batch={viewed} onClose={() => setViewing(null)} /> : null}
      <ConfirmDialog
        open={cancelling !== null}
        title={t('tickets.cancelTitle')}
        message={t('tickets.cancelMessage', { n: cancelling?.quantity ?? 0, profile: cancelling?.profile ?? '' })}
        confirmLabel={t('tickets.cancelConfirm')}
        onConfirm={() => (cancelling ? cancel(cancelling) : undefined)}
        onCancel={() => setCancelling(null)}
      />
    </Page>
  )
}
