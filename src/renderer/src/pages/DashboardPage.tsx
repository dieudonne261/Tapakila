import {
  Body1,
  Body1Strong,
  Button,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarBody,
  Subtitle2,
  Toast,
  ToastTitle,
  tokens,
  useToastController
} from '@fluentui/react-components'
import {
  Add20Regular,
  ArrowSync20Regular,
  Alert20Regular,
  DataTrending20Regular,
  People20Regular,
  PlugConnected20Regular,
  Router24Regular,
  type FluentIcon
} from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import type { RouterStatus, RouterView } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { shortDuration } from '../active/active-list'
import { api } from '../api'
import { Page } from '../components/Page'
import { StatusText } from '../components/StatusText'
import { useAlerts } from '../hooks/useAlerts'
import { useClientCounts } from '../hooks/useClientCounts'
import { useIdentity } from '../hooks/useIdentity'
import { useNow } from '../hooks/useNow'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { useSelectedRouter } from '../hooks/useSelectedRouter'
import { lastSeenText } from '../routers/router-form'
import type { Navigate } from '../shell/routes'
import { availabilityPercent, longDate, routerSummary } from '../shell/shell-logic'
import { TOASTER_ID } from '../toaster'
import { win } from '../win11'

const REFRESH_MS = 10_000

const useStyles = makeStyles({
  // Indicateurs : une ligne de cartes égales, icône et libellé, grand chiffre, détail.
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: tokens.spacingHorizontalL
  },
  kpi: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: '24px 28px',
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard
  },
  kpiLabel: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, color: win.textSecondary },
  kpiIcon: { display: 'flex', fontSize: '20px', color: tokens.colorNeutralForeground1 },
  kpiValue: {
    margin: 0,
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero800,
    lineHeight: tokens.lineHeightHero800,
    fontWeight: tokens.fontWeightSemibold
  },
  kpiTrack: { height: '4px', borderRadius: '2px', backgroundColor: win.track, overflow: 'hidden' },
  kpiBar: {
    height: '100%',
    borderRadius: '2px',
    backgroundColor: tokens.colorBrandBackground,
    transformOrigin: 'left',
    // Remplissage à l'arrivée, puis glissement quand la valeur change.
    animationName: { from: { transform: 'scaleX(0)' }, to: { transform: 'none' } },
    animationDuration: '700ms',
    animationTimingFunction: tokens.curveDecelerateMax,
    transitionProperty: 'width',
    transitionDuration: '500ms',
    transitionTimingFunction: tokens.curveDecelerateMax
  },
  sectionHead: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: tokens.spacingVerticalM
  },
  summary: { color: win.textSecondary },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: tokens.spacingVerticalL,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL}`,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    boxShadow: win.shadow
  },
  grid: {
    display: 'grid',
    // auto-fit : les cartes s'étirent sur toute la largeur, même avec un seul routeur.
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start'
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    padding: tokens.spacingHorizontalL,
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    boxShadow: win.shadow
  },
  head: {
    display: 'grid',
    gridTemplateColumns: '40px minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM
  },
  tile: {
    display: 'grid',
    placeItems: 'center',
    width: '40px',
    height: '40px',
    borderRadius: win.radiusControl,
    backgroundColor: win.subtle,
    fontSize: '24px'
  },
  names: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  heading: { margin: 0 },
  ellipsis: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  secondary: { color: win.textSecondary },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'max-content minmax(0, 1fr)',
    columnGap: tokens.spacingHorizontalXXL,
    rowGap: tokens.spacingVerticalS,
    margin: 0,
    paddingTop: tokens.spacingVerticalM,
    borderTop: `1px solid ${win.divider}`
  },
  term: { color: win.textSecondary, margin: 0 },
  value: {
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  footer: { display: 'flex', justifyContent: 'flex-end', gap: tokens.spacingHorizontalS },
  meters: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  meterHead: { display: 'flex', justifyContent: 'space-between', marginBottom: tokens.spacingVerticalXS },
  high: { backgroundColor: win.critical }
})

function Meter(props: { label: string; percent: number; high?: boolean }) {
  const styles = useStyles()
  return (
    <div>
      <div className={styles.meterHead}>
        <Body1 className={styles.secondary}>{props.label}</Body1>
        <Body1Strong>{`${props.percent} %`}</Body1Strong>
      </div>
      <div className={styles.kpiTrack} aria-hidden>
        <div className={mergeClasses(styles.kpiBar, props.high && styles.high)} style={{ width: `${props.percent}%` }} />
      </div>
    </div>
  )
}

function RouterCard(props: {
  router: RouterView
  status: RouterStatus | undefined
  clients: number | undefined
  now: number
  onOpen: (page: 'active' | 'traffic') => void
}) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const { router, status, now } = props
  const offline = status?.state === 'offline'
  const health = status?.health

  async function reconnect(): Promise<void> {
    const res = await api.routers.reconnect({ id: router.id })
    if (!res.ok) {
      dispatchToast(
        <Toast>
          <ToastTitle>{errorMessage(res.code, res.detail)}</ToastTitle>
        </Toast>,
        { intent: 'error', timeout: 4000 }
      )
    }
  }

  const fact = (term: string, value: string) => (
    <>
      <dt className={styles.term}>
        <Body1>{term}</Body1>
      </dt>
      <dd className={styles.value}>
        <Body1>{value}</Body1>
      </dd>
    </>
  )

  return (
    <article className={styles.card} aria-label={router.name}>
      <div className={styles.head}>
        <span className={styles.tile} aria-hidden>
          <Router24Regular />
        </span>
        <span className={styles.names}>
          <Subtitle2 as="h3" className={mergeClasses(styles.heading, styles.ellipsis)}>
            {router.name}
          </Subtitle2>
          <Body1 className={mergeClasses(styles.ellipsis, styles.secondary)}>
            {router.useTls ? `${router.host}:${router.port}, ${t('routers.ssl')}` : `${router.host}:${router.port}`}
          </Body1>
        </span>
        <StatusText status={status} />
      </div>
      <dl className={styles.facts}>
        {status?.state === 'online' ? (
          <>
            {fact(t('dashboard.clients'), props.clients === undefined ? '—' : String(props.clients))}
            {fact(t('dashboard.uptime'), health ? shortDuration(health.uptime) : '—')}
          </>
        ) : (
          fact(t('routers.lastSeenLabel'), lastSeenText(status?.lastSeenAt ?? null, now))
        )}
        {fact(t('routers.version'), status?.version ?? '—')}
      </dl>
      {health ? (
        <div className={styles.meters}>
          <Meter label={t('dashboard.cpu')} percent={health.cpu} high={health.highCpu} />
          <Meter label={t('dashboard.memory')} percent={health.memory} />
        </div>
      ) : null}
      {health?.highCpu ? (
        <MessageBar intent="warning">
          <MessageBarBody>{t('alerts.cpu', { router: router.name, cpu: health.cpu })}</MessageBarBody>
        </MessageBar>
      ) : null}
      {offline && status.lastError ? (
        <MessageBar intent="error">
          <MessageBarBody>{errorMessage(status.lastError)}</MessageBarBody>
        </MessageBar>
      ) : null}
      {offline ? (
        <div className={styles.footer}>
          <Button icon={<ArrowSync20Regular />} onClick={() => void reconnect()}>
            {t('routers.reconnect')}
          </Button>
        </div>
      ) : (
        <div className={styles.footer}>
          <Button icon={<People20Regular />} onClick={() => props.onOpen('active')}>
            {t('dashboard.openClients')}
          </Button>
          <Button icon={<DataTrending20Regular />} onClick={() => props.onOpen('traffic')}>
            {t('dashboard.openTraffic')}
          </Button>
        </div>
      )}
    </article>
  )
}

function Kpi(props: { icon: FluentIcon; label: string; value: string; detail: string; children?: ReactNode }) {
  const styles = useStyles()
  const Icon = props.icon
  return (
    <section className={styles.kpi} aria-label={props.label}>
      <Body1 className={styles.kpiLabel}>
        <span className={styles.kpiIcon} aria-hidden>
          <Icon />
        </span>
        {props.label}
      </Body1>
      <p className={styles.kpiValue}>{props.value}</p>
      {props.children}
      <Body1 className={styles.secondary}>{props.detail}</Body1>
    </section>
  )
}

/** Résumé sous le titre : état d'ensemble des routeurs. */
function routersLine(summary: { total: number; online: number; offline: number }): string {
  if (summary.total === 0) return t('dashboard.noRouter')
  if (summary.offline === 1) return t('dashboard.offlineOne')
  if (summary.offline > 1) return t('dashboard.offlineMany', { n: summary.offline })
  return t('dashboard.allOnline')
}

export function DashboardPage(props: { onNavigate: Navigate }) {
  const styles = useStyles()
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  const { managerName } = useIdentity()
  const now = useNow(5000)
  const summary = routerSummary(routers, statuses)
  const percent = availabilityPercent(summary)
  const { select } = useSelectedRouter()
  const alerts = useAlerts()
  const counts = useClientCounts(
    routers.filter((r) => statuses.get(r.id)?.state === 'online').map((r) => r.id),
    REFRESH_MS
  )
  const clients = [...counts.values()].reduce((sum, n) => sum + n, 0)
  const alertsDetail =
    alerts.length > 1
      ? t('dashboard.alertsMore', { text: alerts[0]!.text, n: alerts.length - 1 })
      : (alerts[0]?.text ?? t('dashboard.alertsNone'))
  const addRouter = () => props.onNavigate({ page: 'settings', section: 'routers' })
  return (
    <Page
      title={managerName ? t('dashboard.greeting', { name: managerName }) : t('dashboard.greetingAnonymous')}
      subtitle={`${longDate(new Date(now))}, ${routersLine(summary)}`}
      actions={
        <Button appearance="primary" icon={<Add20Regular />} onClick={addRouter}>
          {t('routers.add')}
        </Button>
      }
    >
      {routers.length === 0 ? (
        <div className={styles.empty}>
          <Body1>{t('routers.empty')}</Body1>
        </div>
      ) : (
        <>
          <div className={styles.kpis}>
            <Kpi
              icon={People20Regular}
              label={t('dashboard.clientsLabel')}
              value={counts.size === 0 ? '—' : String(clients)}
              detail={t('dashboard.clientsDetail')}
            />
            <Kpi
              icon={PlugConnected20Regular}
              label={t('dashboard.onlineLabel')}
              value={String(summary.online)}
              detail={
                summary.total === 1
                  ? t('dashboard.onlineDetailOne')
                  : t('dashboard.onlineDetail', { total: summary.total })
              }
            >
              <div className={styles.kpiTrack} aria-hidden>
                <div className={styles.kpiBar} style={{ width: `${percent}%` }} />
              </div>
            </Kpi>
            <Kpi
              icon={Alert20Regular}
              label={t('dashboard.alertsLabel')}
              value={String(alerts.length)}
              detail={alertsDetail}
            />
          </div>
          <section aria-labelledby="dashboard-routers">
            <div className={styles.sectionHead}>
              <Subtitle2 as="h2" id="dashboard-routers" className={styles.heading}>
                {t('settings.tabs.routers')}
              </Subtitle2>
              <Body1 className={styles.summary}>
                {t('routers.summary', { online: summary.online, total: summary.total })}
              </Body1>
            </div>
            <div className={styles.grid}>
              {routers.map((r) => (
                <RouterCard
                  key={r.id}
                  router={r}
                  status={statuses.get(r.id)}
                  clients={counts.get(r.id)}
                  now={now}
                  onOpen={(page) => {
                    select(r.id)
                    props.onNavigate({ page })
                  }}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </Page>
  )
}
