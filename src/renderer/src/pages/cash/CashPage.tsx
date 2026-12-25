import {
  Body1,
  Body1Strong,
  Button,
  createTableColumn,
  Field,
  Input,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarBody,
  Subtitle2,
  Toast,
  ToastTitle,
  tokens,
  Tooltip,
  useToastController,
  type TableColumnDefinition
} from '@fluentui/react-components'
import {
  Add20Regular,
  ChevronLeft20Regular,
  ChevronRight20Regular,
  Delete20Regular,
  DocumentPdf20Regular,
  LockClosed20Regular,
  Print20Regular,
  Router20Regular,
  Subtract20Regular
} from '@fluentui/react-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  CashClosing,
  CashHistory,
  CashMovement,
  CashMoveKind,
  CashPrintInput,
  CashSession,
  CashState
} from '../../../../shared/api'
import { amountRule, numberText, parseAmount } from '../../../../shared/currency'
import { cashLines, clockText, gapText, periodText, priceText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { localIso, neighbour } from '../../../../shared/periods'
import type { Result } from '../../../../shared/result'
import { api } from '../../api'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ListGrid } from '../../components/ListGrid'
import { Page } from '../../components/Page'
import { pollWhileVisible } from '../../hooks/poll'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { CashRoutersDialog } from './CashRoutersDialog'
import { CloseCashDialog } from './CloseCashDialog'
import { MovementDialog } from './MovementDialog'

const REFRESH_MS = 60_000

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXL} 28px`
  },
  form: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, maxWidth: '420px' },
  start: { alignSelf: 'flex-start' },
  lines: { margin: 0, display: 'flex', flexDirection: 'column' },
  line: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    padding: `${tokens.spacingVerticalS} 0`,
    borderBottom: `1px solid ${win.divider}`
  },
  amount: { margin: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
  total: { borderBottom: 'none', alignItems: 'baseline', paddingTop: tokens.spacingVerticalM },
  totalAmount: {
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero800,
    lineHeight: tokens.lineHeightHero800,
    fontWeight: tokens.fontWeightSemibold
  },
  buttons: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS },
  grow: { marginRight: 'auto' },
  section: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  head: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: tokens.spacingHorizontalS },
  heading: { margin: 0 },
  month: { minWidth: '140px', textAlign: 'center' },
  secondary: { color: win.textSecondary },
  cell: { minWidth: 0, overflowWrap: 'anywhere' },
  missing: { color: win.critical },
  extra: { color: win.caution },
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  }
})

function OpenForm(props: { currency: string; previous: CashClosing | null; onOpen: (float: number) => Promise<void> }) {
  const styles = useStyles()
  const { currency } = props
  // Le tiroir contient en principe ce qui a été compté la dernière fois ; rien à proposer si la devise a changé.
  const previous = props.previous?.currency === currency ? props.previous : null
  const [text, setText] = useState(previous ? numberText(previous.counted) : '')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const float = parseAmount(text, currency)

  async function open(): Promise<void> {
    setChecked(true)
    if (float === null || busy) return
    setBusy(true)
    await props.onOpen(float)
    setBusy(false)
  }

  return (
    <section className={styles.card}>
      <Body1Strong>{t('cash.closed')}</Body1Strong>
      <div className={styles.form}>
        <Field
          data-guide="cash.float"
          label={`${t('cash.float')} (${currency})`}
          required
          hint={previous ? t('cash.floatHint', { amount: priceText(previous.counted, currency) }) : undefined}
          validationMessage={checked && float === null ? amountRule(currency) : undefined}
        >
          <Input
            inputMode="decimal"
            value={text}
            maxLength={20}
            onChange={(_e, d) => setText(d.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void open()
            }}
          />
        </Field>
        <Button className={styles.start} appearance="primary" disabled={busy} onClick={() => void open()}>
          {t('cash.open')}
        </Button>
      </div>
    </section>
  )
}

function OpenCash(props: { session: CashSession; onMove: (kind: CashMoveKind) => void; onClose: () => void }) {
  const styles = useStyles()
  return (
    <section className={styles.card}>
      <dl className={styles.lines}>
        {cashLines(props.session).map((line) => (
          <div key={line.key} className={styles.line} data-guide={line.key === 'sales' ? 'cash.sales' : undefined}>
            <dt>{line.label}</dt>
            <dd className={styles.amount}>{line.amount}</dd>
          </div>
        ))}
        <div className={mergeClasses(styles.line, styles.total)} data-guide="cash.expected">
          <dt>
            <Body1Strong>{t('cash.expected')}</Body1Strong>
          </dt>
          <dd className={mergeClasses(styles.amount, styles.totalAmount)}>{priceText(props.session.expected, props.session.currency)}</dd>
        </div>
      </dl>
      <div className={styles.buttons}>
        <Button data-guide="cash.in" icon={<Add20Regular />} onClick={() => props.onMove('in')}>
          {t('cash.kinds.in')}
        </Button>
        <Button
          data-guide="cash.out"
          className={styles.grow}
          icon={<Subtract20Regular />}
          onClick={() => props.onMove('out')}
        >
          {t('cash.kinds.out')}
        </Button>
        <Button
          data-guide="cash.close"
          data-guide-go="cash.close"
          appearance="primary"
          icon={<LockClosed20Regular />}
          onClick={props.onClose}
        >
          {t('cash.close.action')}
        </Button>
      </div>
    </section>
  )
}

export function CashPage() {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const statuses = useRouterStatuses()
  const [state, setState] = useState<CashState | null>(null)
  const [history, setHistory] = useState<CashHistory | null>(null)
  // `null` : mois en cours.
  const [month, setMonth] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [moving, setMoving] = useState<CashMoveKind | null>(null)
  const [removing, setRemoving] = useState<CashMovement | null>(null)
  const [closing, setClosing] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [printing, setPrinting] = useState(false)
  const request = useRef(0)

  // Devise de la caisse ouverte : celle de ses entrées et sorties.
  const currency = state?.currency ?? ''

  const day = useCallback((): string => month ?? localIso(new Date()).slice(0, 10), [month])
  const load = useCallback(async (): Promise<void> => {
    const current = ++request.current
    const [now, past] = await Promise.all([api.cash.state(), api.cash.history({ day: day() })])
    // Réponse d'un autre mois, ou d'avant une action : la plus récente gagne.
    if (current !== request.current) return
    if (now.ok) setState(now.value)
    if (past.ok) setHistory(past.value)
    const failed = !now.ok ? now : !past.ok ? past : null
    setError(failed ? errorMessage(failed.code, failed.detail) : null)
  }, [day])

  useEffect(() => {
    const stop = pollWhileVisible(load, REFRESH_MS)
    const off = api.on.salesChanged(() => void load())
    return () => {
      request.current += 1
      stop()
      off()
    }
  }, [load])

  const toast = useCallback(
    (title: string, intent: 'success' | 'warning' | 'error' = 'success'): void => {
      dispatchToast(
        <Toast>
          <ToastTitle>{title}</ToastTitle>
        </Toast>,
        { intent, timeout: intent === 'success' ? 3000 : 6000 }
      )
    },
    [dispatchToast]
  )

  /** Action, puis relecture ; un échec est annoncé. */
  async function act(call: Promise<Result<unknown>>, done: string): Promise<void> {
    const res = await call
    if (res.ok) toast(done)
    else toast(errorMessage(res.code, res.detail), 'error')
    await load()
  }

  const print = useCallback(
    async (input: CashPrintInput): Promise<void> => {
      setPrinting(true)
      const res = await api.cash.print(input)
      setPrinting(false)
      if (!res.ok) toast(errorMessage(res.code, res.detail), 'error')
      else if (res.value) toast(t(input.output === 'pdf' ? 'cash.saved' : 'cash.printed'))
    },
    [toast]
  )

  const moveColumns = useMemo<TableColumnDefinition<CashMovement>[]>(
    () => [
      createTableColumn<CashMovement>({
        columnId: 'at',
        compare: (a, b) => a.id - b.id,
        renderHeaderCell: () => t('cash.columns.at'),
        renderCell: (m) => clockText(m.at)
      }),
      createTableColumn<CashMovement>({
        columnId: 'reason',
        compare: (a, b) => a.reason.localeCompare(b.reason, 'fr'),
        renderHeaderCell: () => t('cash.columns.reason'),
        renderCell: (m) => <div className={styles.cell}>{m.reason}</div>
      }),
      createTableColumn<CashMovement>({
        columnId: 'kind',
        compare: (a, b) => a.kind.localeCompare(b.kind),
        renderHeaderCell: () => t('cash.columns.kind'),
        renderCell: (m) => t(`cash.kinds.${m.kind}`)
      }),
      createTableColumn<CashMovement>({
        columnId: 'amount',
        compare: (a, b) => a.amount - b.amount,
        renderHeaderCell: () => t('cash.columns.amount'),
        renderCell: (m) => `${m.kind === 'in' ? '+' : '−'} ${priceText(m.amount, currency)}`
      }),
      createTableColumn<CashMovement>({
        columnId: 'actions',
        renderHeaderCell: () => t('cash.columns.actions'),
        renderCell: (m) => (
          <Tooltip content={t('cash.remove')} relationship="label">
            <Button appearance="subtle" icon={<Delete20Regular />} onClick={() => setRemoving(m)} />
          </Tooltip>
        )
      })
    ],
    [styles, currency]
  )

  const closingColumns = useMemo<TableColumnDefinition<CashClosing>[]>(
    () => [
      createTableColumn<CashClosing>({
        columnId: 'closedAt',
        compare: (a, b) => a.id - b.id,
        renderHeaderCell: () => t('cash.columns.closedAt'),
        renderCell: (c) => clockText(c.closedAt)
      }),
      createTableColumn<CashClosing>({
        columnId: 'sales',
        compare: (a, b) => a.sales.amount - b.sales.amount,
        renderHeaderCell: () => t('cash.columns.sales'),
        renderCell: (c) => priceText(c.sales.amount, c.currency)
      }),
      createTableColumn<CashClosing>({
        columnId: 'expected',
        compare: (a, b) => a.expected - b.expected,
        renderHeaderCell: () => t('cash.columns.expected'),
        renderCell: (c) => priceText(c.expected, c.currency)
      }),
      createTableColumn<CashClosing>({
        columnId: 'counted',
        compare: (a, b) => a.counted - b.counted,
        renderHeaderCell: () => t('cash.columns.counted'),
        renderCell: (c) => priceText(c.counted, c.currency)
      }),
      createTableColumn<CashClosing>({
        columnId: 'gap',
        compare: (a, b) => a.gap - b.gap,
        renderHeaderCell: () => t('cash.columns.gap'),
        renderCell: (c) => (
          <div className={styles.cell}>
            <div className={c.gap < 0 ? styles.missing : c.gap > 0 ? styles.extra : undefined}>
              {gapText(c.gap, c.currency)}
            </div>
            {c.comment === '' ? null : <div className={styles.secondary}>{c.comment}</div>}
          </div>
        )
      }),
      createTableColumn<CashClosing>({
        columnId: 'actions',
        renderHeaderCell: () => t('cash.columns.actions'),
        renderCell: (c) => (
          <>
            <Tooltip content={t('cash.print')} relationship="label">
              <Button
                appearance="subtle"
                icon={<Print20Regular />}
                disabled={printing}
                onClick={() => void print({ target: { id: c.id }, output: 'printer' })}
              />
            </Tooltip>
            <Tooltip content={t('cash.pdf')} relationship="label">
              <Button
                appearance="subtle"
                icon={<DocumentPdf20Regular />}
                disabled={printing}
                onClick={() => void print({ target: { id: c.id }, output: 'pdf' })}
              />
            </Tooltip>
          </>
        )
      })
    ],
    [styles, print, printing]
  )

  const session = state?.session ?? null
  const counted = state?.routers.filter((r) => r.inCash) ?? []
  const offline = counted.filter((r) => statuses.get(r.id)?.state !== 'online').map((r) => r.name)
  const foreign = counted.filter((r) => r.currency !== currency).map((r) => `${r.name} (${r.currency})`)
  const subtitle = session
    ? t('cash.openedAt', { date: clockText(session.openedAt) })
    : state?.previous
      ? t('cash.lastClosed', { date: clockText(state.previous.closedAt) })
      : undefined

  return (
    <Page
      title={t('cash.title')}
      subtitle={subtitle}
      actions={
        state ? (
          <Button
            data-guide="cash.routers"
            data-guide-go="cash.routers"
            icon={<Router20Regular />}
            onClick={() => setChoosing(true)}
          >
            {t('cash.routers.action')}
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      ) : null}
      {state && state.routers.length > 0 && counted.length === 0 ? (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{t('cash.noRouter')}</MessageBarBody>
        </MessageBar>
      ) : null}
      {foreign.length > 0 ? (
        <MessageBar intent="warning" layout="multiline">
          <MessageBarBody>{t('cash.otherCurrency', { currency, list: foreign.join(', ') })}</MessageBarBody>
        </MessageBar>
      ) : null}
      {session && offline.length > 0 ? (
        <MessageBar intent="info" layout="multiline">
          <MessageBarBody>{t('sales.offline', { list: offline.join(', ') })}</MessageBarBody>
        </MessageBar>
      ) : null}

      {session ? (
        <>
          <OpenCash session={session} onMove={setMoving} onClose={() => setClosing(true)} />
          <section className={styles.section} data-guide="cash.movements">
            <Subtitle2 as="h2" className={styles.heading}>
              {t('cash.movements')}
            </Subtitle2>
            {session.movements.length === 0 ? (
              <Body1 className={styles.secondary}>{t('cash.noMovement')}</Body1>
            ) : (
              <ListGrid
                label={t('cash.movements')}
                items={session.movements}
                columns={moveColumns}
                rowId={(m) => String(m.id)}
                sortBy="at"
                descending
                wide={WIDE}
                minWidth={700}
                stale={false}
              />
            )}
          </section>
        </>
      ) : state ? (
        <OpenForm
          key={`${state.previous?.id ?? 0} ${currency}`}
          currency={currency}
          previous={state.previous}
          onOpen={(float) => act(api.cash.open({ float }), t('cash.opened'))}
        />
      ) : null}

      {history ? (
        <section className={styles.section} data-guide="cash.closings">
          <div className={styles.head}>
            <Subtitle2 as="h2" className={styles.heading}>
              {t('cash.closings')}
            </Subtitle2>
            <Tooltip content={t('cash.before')} relationship="label">
              <Button
                appearance="subtle"
                icon={<ChevronLeft20Regular />}
                onClick={() => setMonth(neighbour('month', day(), -1))}
              />
            </Tooltip>
            <Body1Strong className={styles.month}>{periodText('month', history.period.from)}</Body1Strong>
            <Tooltip content={t('cash.after')} relationship="label">
              <Button
                className={styles.grow}
                appearance="subtle"
                icon={<ChevronRight20Regular />}
                disabled={history.period.current}
                onClick={() => setMonth(neighbour('month', day(), 1))}
              />
            </Tooltip>
            {history.closings.length > 0 ? (
              <>
                <Button
                  icon={<Print20Regular />}
                  disabled={printing}
                  onClick={() => void print({ target: { day: day() }, output: 'printer' })}
                >
                  {t('cash.printMonth')}
                </Button>
                <Button
                  icon={<DocumentPdf20Regular />}
                  disabled={printing}
                  onClick={() => void print({ target: { day: day() }, output: 'pdf' })}
                >
                  {t('cash.pdfMonth')}
                </Button>
              </>
            ) : null}
          </div>
          {history.closings.length === 0 ? (
            <Body1 className={styles.empty}>{t('cash.noClosing')}</Body1>
          ) : (
            <>
              {history.totals.map((total) => (
                <Body1 key={total.currency} className={styles.secondary}>
                  {t('cash.missingTotal')} : {priceText(Math.abs(total.missing), total.currency)}. {t('cash.extraTotal')} :{' '}
                  {priceText(total.extra, total.currency)}.
                </Body1>
              ))}
              <ListGrid
                label={t('cash.closings')}
                items={history.closings}
                columns={closingColumns}
                rowId={(c) => String(c.id)}
                sortBy="closedAt"
                descending
                wide={WIDE}
                minWidth={860}
                stale={false}
              />
            </>
          )}
        </section>
      ) : null}

      {moving ? (
        <MovementDialog
          kind={moving}
          currency={currency}
          onClose={() => setMoving(null)}
          onDone={() => {
            toast(t(moving === 'in' ? 'cash.move.savedIn' : 'cash.move.savedOut'))
            setMoving(null)
            void load()
          }}
        />
      ) : null}
      {removing ? (
        <ConfirmDialog
          open
          title={t('cash.remove')}
          message={t('cash.removeMessage', { reason: removing.reason, amount: priceText(removing.amount, currency) })}
          confirmLabel={t('cash.remove')}
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            await act(api.cash.removeMovement({ id: removing.id }), t('cash.removed'))
            setRemoving(null)
          }}
        />
      ) : null}
      {closing && session ? (
        <CloseCashDialog
          session={session}
          offline={offline}
          onReload={load}
          onClose={() => setClosing(false)}
          onDone={(done) => {
            setClosing(false)
            toast(t('cash.close.done', { gap: gapText(done.gap, done.currency) }), done.gap === 0 ? 'success' : 'warning')
            void load()
          }}
        />
      ) : null}
      {choosing && state ? (
        <CashRoutersDialog
          routers={state.routers}
          currency={currency}
          open={session !== null}
          onClose={() => setChoosing(false)}
          onDone={() => {
            setChoosing(false)
            toast(t('cash.routers.saved'))
            void load()
          }}
        />
      ) : null}
    </Page>
  )
}

const WIDE = ['reason', 'gap', 'closedAt', 'at']
