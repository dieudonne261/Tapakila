import {
  Body1,
  Button,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  Spinner,
  Subtitle2,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  tokens
} from '@fluentui/react-components'
import { Add20Regular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import type { RouterView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { Page } from '../../components/Page'
import { SeriesKey, TrafficChart } from '../../components/TrafficChart'
import { pastTraffic } from '../../demo/session'
import { pollWhileVisible } from '../../hooks/poll'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'
import { useSelectedRouter } from '../../hooks/useSelectedRouter'
import type { Navigate } from '../../shell/routes'
import { addSample, emptyHistory, rateText, shownInterface } from '../../traffic/traffic-series'
import { win } from '../../win11'

const REFRESH_MS = 2000
const choiceKey = (routerId: number): string => `tapakila.trafficInterface.${routerId}`

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalXL}`
  },
  table: { padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}` },
  stale: { opacity: 0.55 },
  head: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '40px', rowGap: tokens.spacingVerticalM },
  name: { margin: 0, marginRight: 'auto' },
  figure: { display: 'grid', gridTemplateColumns: 'auto 1fr', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
  value: {
    gridColumn: '1 / -1',
    minWidth: '150px',
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeBase600,
    lineHeight: tokens.lineHeightBase600,
    fontWeight: tokens.fontWeightSemibold,
    fontVariantNumeric: 'tabular-nums'
  },
  secondary: { color: win.textSecondary },
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  },
  row: { cursor: 'pointer' },
  selected: { backgroundColor: win.itemSelected, ':hover': { backgroundColor: win.itemSelected } },
  number: { fontVariantNumeric: 'tabular-nums' },
  // Vrai bouton pour le clavier et le Narrateur ; toute la ligne répond à la souris.
  choose: {
    font: 'inherit',
    color: 'inherit',
    background: 'none',
    border: 'none',
    padding: '2px 4px',
    marginLeft: '-4px',
    borderRadius: '6px',
    cursor: 'pointer',
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` }
  },
  chosen: { fontWeight: tokens.fontWeightSemibold }
})

export function TrafficPage(props: { onNavigate: Navigate }) {
  const styles = useStyles()
  const { router } = useSelectedRouter()
  if (router) return <RouterTraffic key={router.id} router={router} />
  return (
    <Page
      title={t('traffic.title')}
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

function RouterTraffic({ router }: { router: RouterView }) {
  const styles = useStyles()
  const routerId = router.id
  const status = useRouterStatuses().get(routerId)
  const online = status?.state === 'online'
  // Visite avec données d'exemple : la courbe est déjà tracée.
  const [history, setHistory] = useState(() => pastTraffic().reduce(addSample, emptyHistory))
  const [error, setError] = useState<string | null>(null)
  const [chosen, setChosen] = useState(() => localStorage.getItem(choiceKey(routerId)))

  useEffect(() => {
    if (!online) return
    let alive = true
    const stop = pollWhileVisible(async () => {
      const res = await api.monitor.traffic({ routerId })
      if (!alive) return
      if (res.ok) setHistory((h) => addSample(h, res.value))
      setError(res.ok ? null : errorMessage(res.code, res.detail))
    }, REFRESH_MS)
    return () => {
      alive = false
      stop()
    }
  }, [routerId, online])

  const interfaces = history.last?.interfaces ?? []
  const shown = shownInterface(interfaces, chosen)
  const rates = (shown === null ? undefined : history.series.get(shown)) ?? []
  const current = rates.at(-1)

  function choose(name: string): void {
    localStorage.setItem(choiceKey(routerId), name)
    setChosen(name)
  }

  return (
    <Page title={t('traffic.title')} subtitle={t('profiles.subtitle', { router: router.name })}>
      {status && !online ? (
        <MessageBar intent="warning">
          <MessageBarBody>
            {t(status.state === 'connecting' ? 'profiles.connecting' : 'traffic.offline', { router: router.name })}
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
      {online && error ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      ) : null}
      {online && !history.last && !error ? <Spinner label={t('traffic.loading')} /> : null}
      {history.last && shown === null ? <Body1 className={styles.empty}>{t('traffic.empty')}</Body1> : null}
      {history.last && shown !== null ? (
        <>
          <section
            className={mergeClasses(styles.card, !online && styles.stale)}
            aria-label={shown}
            data-guide="traffic.chart"
          >
            <div className={styles.head}>
              <Subtitle2 as="h2" className={styles.name}>
                {shown}
              </Subtitle2>
              {(['down', 'up'] as const).map((key) => (
                <div key={key} className={styles.figure}>
                  <SeriesKey series={key} />
                  <Body1 className={styles.secondary}>{t(`traffic.${key}`)}</Body1>
                  <span className={styles.value}>{rateText(current?.[key] ?? null)}</span>
                </div>
              ))}
            </div>
            <TrafficChart
              label={t('traffic.chartLabel', {
                name: shown,
                down: rateText(current?.down ?? null),
                up: rateText(current?.up ?? null)
              })}
              rates={rates}
              now={history.last.at}
            />
          </section>
          <section
            className={mergeClasses(styles.card, styles.table, !online && styles.stale)}
            data-guide="traffic.interfaces"
          >
            <Table aria-label={t('traffic.interfaces')}>
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>{t('traffic.columns.name')}</TableHeaderCell>
                  <TableHeaderCell data-guide="traffic.side">{t('traffic.columns.side')}</TableHeaderCell>
                  <TableHeaderCell>{t('traffic.down')}</TableHeaderCell>
                  <TableHeaderCell>{t('traffic.up')}</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {interfaces.map((i) => {
                  const last = history.series.get(i.name)?.at(-1)
                  const selected = i.name === shown
                  return (
                    <TableRow
                      key={i.name}
                      className={mergeClasses(styles.row, selected && styles.selected)}
                      onClick={() => choose(i.name)}
                    >
                      <TableCell>
                        <button
                          type="button"
                          className={mergeClasses(styles.choose, selected && styles.chosen)}
                          aria-pressed={selected}
                        >
                          {i.name}
                        </button>
                      </TableCell>
                      <TableCell data-guide="traffic.side">
                        {t(!i.running ? 'traffic.side.down' : i.clientSide ? 'traffic.side.clients' : 'traffic.side.other')}
                      </TableCell>
                      <TableCell className={styles.number}>{rateText(last?.down ?? null)}</TableCell>
                      <TableCell className={styles.number}>{rateText(last?.up ?? null)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </section>
        </>
      ) : null}
    </Page>
  )
}
