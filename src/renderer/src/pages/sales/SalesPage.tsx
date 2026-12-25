import {
  Body1,
  Body1Strong,
  Button,
  createTableColumn,
  Dropdown,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Option,
  Subtitle2,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  TabList,
  Toast,
  ToastTitle,
  tokens,
  Tooltip,
  useToastController,
  type TableColumnDefinition
} from '@fluentui/react-components'
import {
  ArrowTrending20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  DismissCircle20Regular,
  DocumentPdf20Regular,
  DocumentTable20Regular,
  MoneyHand20Regular,
  TicketDiagonal20Regular
} from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ExportFormat, SalesQuery, SalesReport, SaleTotal, SaleView, SilentProfile } from '../../../../shared/api'
import { periodText, priceText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { localIso, neighbour, PERIOD_KINDS, type PeriodKind } from '../../../../shared/periods'
import { api } from '../../api'
import { BarChart } from '../../components/BarChart'
import { Kpi, KpiRow } from '../../components/Kpi'
import { CellText } from '../../components/CellText'
import { ListGrid } from '../../components/ListGrid'
import { Page } from '../../components/Page'
import { pollWhileVisible } from '../../hooks/poll'
import { useNow } from '../../hooks/useNow'
import { useRouters } from '../../hooks/useRouters'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import { lastSeenText } from '../../routers/router-form'
import {
  bucketLabel,
  bucketTitle,
  changeText,
  compareLabel,
  isEmpty,
  missingRouters,
  shownBuckets,
  soldAtText
} from '../../sales/sales-view'
import type { Navigate } from '../../shell/routes'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { CancelSaleDialog } from './CancelSaleDialog'

/** Fait avancer la comparaison « à la même heure » ; les nouvelles ventes arrivent par événement. */
const REFRESH_MS = 60_000

const useStyles = makeStyles({
  bar: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacingHorizontalM },
  tabs: { marginLeft: '-10px' },
  period: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalXS, marginRight: 'auto' },
  periodText: { minWidth: '190px', textAlign: 'center' },
  choice: { minWidth: '180px' },
  currency: { minWidth: '90px' },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    minWidth: 0,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalXL}`
  },
  two: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start'
  },
  heading: { margin: 0 },
  number: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  detailHead: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacingHorizontalM },
  grow: { marginRight: 'auto' },
  detail: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  secondary: { color: win.textSecondary },
  cell: { minWidth: 0, overflowWrap: 'anywhere' },
  cancelled: { textDecorationLine: 'line-through', color: win.textSecondary },
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  }
})

function LastRead({ at }: { at: string }) {
  return <>{t('sales.lastRead', { when: lastSeenText(at, useNow(5000)) })}</>
}

function Totals(props: { title: string; column: string; rows: readonly SaleTotal[]; currency: string }) {
  const styles = useStyles()
  return (
    <section className={styles.card}>
      <Subtitle2 as="h2" className={styles.heading}>
        {props.title}
      </Subtitle2>
      <Table size="small" aria-label={props.title}>
        <TableHeader>
          <TableRow>
            <TableHeaderCell>{props.column}</TableHeaderCell>
            <TableHeaderCell>{t('sales.sold')}</TableHeaderCell>
            <TableHeaderCell>{t('sales.amount')}</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {props.rows.map((row) => (
            <TableRow key={row.name}>
              <TableCell>{row.name}</TableCell>
              <TableCell>{row.count}</TableCell>
              <TableCell>{priceText(row.amount, props.currency)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}

export function SalesPage({ onNavigate }: { onNavigate: Navigate }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const { routers } = useRouters()
  const { select } = useSelectedRouter()
  const statuses = useRouterStatuses()
  const [kind, setKind] = useState<PeriodKind>('day')
  // `null` : aujourd'hui, même si la page reste ouverte après minuit.
  const [day, setDay] = useState<string | null>(null)
  const [routerId, setRouterId] = useState<number | null>(null)
  const [currency, setCurrency] = useState<string | null>(null)
  const [report, setReport] = useState<{ kind: PeriodKind; data: SalesReport } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [silent, setSilent] = useState<SilentProfile[]>([])
  const [cancelling, setCancelling] = useState<SaleView | null>(null)
  const [exporting, setExporting] = useState(false)
  const request = useRef(0)

  const query = useCallback(
    (): SalesQuery => ({ kind, day: day ?? localIso(new Date()).slice(0, 10), routerId, currency }),
    [kind, day, routerId, currency]
  )

  useEffect(() => {
    const load = async (): Promise<void> => {
      const current = ++request.current
      const res = await api.sales.report(query())
      // Une réponse d'une autre période ou d'un autre routeur ne remplace pas la plus récente.
      if (current !== request.current) return
      if (res.ok) setReport({ kind, data: res.value })
      setError(res.ok ? null : errorMessage(res.code, res.detail))
    }
    const stop = pollWhileVisible(load, REFRESH_MS)
    const off = api.on.salesChanged(() => void load())
    return () => {
      request.current += 1
      stop()
      off()
    }
  }, [query, kind])

  const onlineKey = routers.filter((r) => statuses.get(r.id)?.state === 'online').map((r) => r.id).join(',')
  useEffect(() => {
    let alive = true
    void api.sales.silentProfiles().then((res) => {
      if (alive && res.ok) setSilent(res.value)
    })
    return () => {
      alive = false
    }
  }, [onlineKey])

  const toast = (title: string, intent: 'success' | 'error'): void => {
    dispatchToast(
      <Toast>
        <ToastTitle>{title}</ToastTitle>
      </Toast>,
      { intent, timeout: intent === 'success' ? 3000 : 6000 }
    )
  }

  async function exportAs(format: ExportFormat): Promise<void> {
    setExporting(true)
    const res = await api.sales.export({ query: query(), format })
    setExporting(false)
    if (!res.ok) toast(errorMessage(res.code, res.detail), 'error')
    else if (res.value) toast(t('sales.exported'), 'success')
  }

  const columns = useMemo<TableColumnDefinition<SaleView>[]>(
    () => [
      createTableColumn<SaleView>({
        columnId: 'date',
        compare: (a, b) => a.soldAt.localeCompare(b.soldAt) || a.id - b.id,
        renderHeaderCell: () => t('sales.columns.date'),
        renderCell: (s) => (
          <div>
            <div>{soldAtText(s.soldAt)}</div>
            {s.clockLost ? <div className={styles.secondary}>{t('sales.clockLost')}</div> : null}
          </div>
        )
      }),
      createTableColumn<SaleView>({
        columnId: 'code',
        compare: (a, b) => a.code.localeCompare(b.code, 'fr'),
        renderHeaderCell: () => t('sales.columns.code'),
        renderCell: (s) => (
          <div className={styles.cell}>
            <div className={s.cancelReason === null ? undefined : styles.cancelled}>{s.code}</div>
            {s.cancelReason === null ? null : (
              <div className={styles.secondary}>{t('sales.cancelledFor', { reason: s.cancelReason })}</div>
            )}
          </div>
        )
      }),
      createTableColumn<SaleView>({
        columnId: 'profile',
        compare: (a, b) => a.profile.localeCompare(b.profile, 'fr', { numeric: true }),
        renderHeaderCell: () => t('sales.columns.profile'),
        renderCell: (s) => <CellText text={s.profile} />
      }),
      createTableColumn<SaleView>({
        columnId: 'router',
        compare: (a, b) => a.router.localeCompare(b.router, 'fr', { numeric: true }),
        renderHeaderCell: () => t('sales.columns.router'),
        renderCell: (s) => <CellText text={s.router} />
      }),
      createTableColumn<SaleView>({
        columnId: 'price',
        compare: (a, b) => a.price - b.price,
        renderHeaderCell: () => t('sales.columns.price'),
        renderCell: (s) => (
          <span className={s.cancelReason === null ? undefined : styles.cancelled}>{priceText(s.price, s.currency)}</span>
        )
      }),
      createTableColumn<SaleView>({
        columnId: 'actions',
        renderHeaderCell: () => t('sales.columns.actions'),
        renderCell: (s) =>
          s.cancelReason === null ? (
            <Tooltip content={t('sales.cancel.title')} relationship="label">
              <Button
                data-guide="sales.cancel"
                appearance="subtle"
                icon={<DismissCircle20Regular />}
                onClick={() => setCancelling(s)}
              />
            </Tooltip>
          ) : null
      })
    ],
    [styles]
  )

  const data = report?.data
  const shownKind = report?.kind ?? kind
  const change = data ? changeText(data.total.amount, data.previous.amount) : null
  const offline = missingRouters(routers, (id) => statuses.get(id)?.state === 'online', routerId)
  const warned = silent.filter((p) => routerId === null || p.routerId === routerId)
  const money = (amount: number): string => priceText(amount, data?.currency ?? '')

  return (
    <Page title={t('sales.title')} subtitle={data?.lastReadAt ? <LastRead at={data.lastReadAt} /> : undefined}>
      <div className={styles.bar}>
        <TabList
          className={styles.tabs}
          data-guide="sales.period"
          selectedValue={kind}
          onTabSelect={(_e, d) => setKind(d.value as PeriodKind)}
          aria-label={t('sales.period')}
        >
          {PERIOD_KINDS.map((k) => (
            <Tab key={k} value={k} data-guide-go={k === 'month' ? 'sales.month' : undefined}>
              {t(`sales.kinds.${k}`)}
            </Tab>
          ))}
        </TabList>
        <div className={styles.period} data-guide="sales.arrows">
          <Tooltip content={t('sales.before')} relationship="label">
            <Button
              appearance="subtle"
              icon={<ChevronLeft20Regular />}
              onClick={() => setDay(neighbour(kind, query().day, -1))}
            />
          </Tooltip>
          <Body1Strong className={styles.periodText}>{data ? periodText(shownKind, data.period.from) : ''}</Body1Strong>
          <Tooltip content={t('sales.after')} relationship="label">
            <Button
              appearance="subtle"
              icon={<ChevronRight20Regular />}
              disabled={!data || data.period.current}
              onClick={() => setDay(neighbour(kind, query().day, 1))}
            />
          </Tooltip>
          {data && !data.period.current ? (
            <Button appearance="subtle" onClick={() => setDay(null)}>
              {t('sales.today')}
            </Button>
          ) : null}
        </div>
        {data && data.currencies.length > 1 ? (
          <Dropdown
            className={styles.currency}
            aria-label={t('sales.currency')}
            value={data.currency}
            selectedOptions={[data.currency]}
            onOptionSelect={(_e, d) => setCurrency(d.optionValue ?? null)}
          >
            {data.currencies.map((c) => (
              <Option key={c} value={c}>
                {c}
              </Option>
            ))}
          </Dropdown>
        ) : null}
        <Dropdown
          className={styles.choice}
          data-guide="sales.routers"
          aria-label={t('sales.columns.router')}
          value={routers.find((r) => r.id === routerId)?.name ?? t('sales.allRouters')}
          selectedOptions={[String(routerId ?? '')]}
          onOptionSelect={(_e, d) => setRouterId(d.optionValue ? Number(d.optionValue) : null)}
        >
          <Option value="">{t('sales.allRouters')}</Option>
          {routers.map((r) => (
            <Option key={r.id} value={String(r.id)}>
              {r.name}
            </Option>
          ))}
        </Dropdown>
      </div>

      {error ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      ) : null}
      {warned.length > 0 ? (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>
            {t('sales.silent', { list: warned.map((p) => `${p.profile} (${p.router})`).join(', ') })}
          </MessageBarBody>
          <MessageBarActions>
            <Button
              size="medium"
              onClick={() => {
                select(warned[0]!.routerId)
                onNavigate({ page: 'profiles' })
              }}
            >
              {t('tickets.dialog.openProfiles')}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {offline.length > 0 ? (
        <MessageBar intent="info" layout="multiline">
          <MessageBarBody>{t('sales.offline', { list: offline.join(', ') })}</MessageBarBody>
        </MessageBar>
      ) : null}

      {data ? (
        <>
          <KpiRow>
            <Kpi
              icon={MoneyHand20Regular}
              label={t('sales.amount')}
              value={money(data.total.amount)}
              detail={periodText(shownKind, data.period.from)}
            />
            <Kpi
              icon={TicketDiagonal20Regular}
              label={t('sales.tickets')}
              value={String(data.total.count)}
              detail={`${compareLabel(shownKind, data.period.current)} : ${data.previous.count}`}
            />
            <Kpi
              guide="sales.change"
              icon={ArrowTrending20Regular}
              label={t('sales.change')}
              value={change ?? '—'}
              detail={`${compareLabel(shownKind, data.period.current)} : ${money(data.previous.amount)}`}
            />
          </KpiRow>
          {isEmpty(data) ? (
            <Body1 className={styles.empty}>{t('sales.empty')}</Body1>
          ) : (
            <>
              <section className={styles.card} data-guide="sales.chart">
                <Subtitle2 as="h2" className={styles.heading}>
                  {t(shownKind === 'day' ? 'sales.byHour' : 'sales.byDay')}
                </Subtitle2>
                <BarChart
                  label={t('sales.chartLabel', { period: periodText(shownKind, data.period.from), amount: money(data.total.amount) })}
                  format={money}
                  bars={shownBuckets(shownKind, data.buckets).map((b) => ({
                    key: b.name,
                    label: bucketLabel(shownKind, b.name),
                    title: bucketTitle(shownKind, b.name),
                    detail: t('sales.soldCount', { n: b.count }),
                    value: b.amount
                  }))}
                />
              </section>
              <div className={styles.two} data-guide="sales.totals">
                <Totals title={t('sales.byProfile')} column={t('sales.columns.profile')} rows={data.byProfile} currency={data.currency} />
                <Totals title={t('sales.byRouter')} column={t('sales.columns.router')} rows={data.byRouter} currency={data.currency} />
              </div>
              <section className={styles.detail}>
                <div className={styles.detailHead}>
                  <Subtitle2 as="h2" className={mergeClasses(styles.heading, styles.grow)}>
                    {t('sales.detail')}
                  </Subtitle2>
                  <Button
                    data-guide="sales.export"
                    icon={<DocumentTable20Regular />}
                    disabled={exporting}
                    onClick={() => void exportAs('xlsx')}
                  >
                    {t('sales.exportXlsx')}
                  </Button>
                  <Button
                    data-guide="sales.export"
                    icon={<DocumentPdf20Regular />}
                    disabled={exporting}
                    onClick={() => void exportAs('pdf')}
                  >
                    {t('sales.exportPdf')}
                  </Button>
                </div>
                {data.salesTotal > data.sales.length ? (
                  <Body1 className={styles.secondary}>
                    {t('sales.limited', { shown: data.sales.length, total: data.salesTotal })}
                  </Body1>
                ) : null}
                <ListGrid
                  label={t('sales.detail')}
                  items={data.sales}
                  columns={columns}
                  rowId={(s) => String(s.id)}
                  sortBy="date"
                  descending
                  wide={WIDE}
                  minWidth={780}
                  stale={false}
                />
              </section>
            </>
          )}
        </>
      ) : null}
      {cancelling ? (
        <CancelSaleDialog
          sale={cancelling}
          onClose={() => setCancelling(null)}
          onDone={() => {
            setCancelling(null)
            toast(t('sales.cancel.done', { code: cancelling.code }), 'success')
          }}
        />
      ) : null}
    </Page>
  )
}

const WIDE = ['date', 'code']
