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
import { Add20Regular, ArrowSync20Regular, Router24Regular } from '@fluentui/react-icons'
import type { RouterStatus, RouterView } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { api } from '../api'
import { Page } from '../components/Page'
import { StatusText } from '../components/StatusText'
import { useNow } from '../hooks/useNow'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { lastSeenText } from '../routers/router-form'
import type { Navigate } from '../shell/routes'
import { TOASTER_ID } from '../toaster'
import { win } from '../win11'

const useStyles = makeStyles({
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
  footer: { display: 'flex', justifyContent: 'flex-end' }
})

function RouterCard(props: { router: RouterView; status: RouterStatus | undefined; now: number }) {
  const styles = useStyles()
  const { dispatchToast } = useToastController(TOASTER_ID)
  const { router, status, now } = props
  const offline = status?.state === 'offline'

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
        {fact(t('routers.identity'), status?.identity ?? '—')}
        {fact(t('routers.version'), status?.version ?? '—')}
        {fact(t('routers.lastSeenLabel'), lastSeenText(status?.lastSeenAt ?? null, now))}
      </dl>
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
      ) : null}
    </article>
  )
}

export function DashboardPage(props: { onNavigate: Navigate }) {
  const styles = useStyles()
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  const now = useNow(5000)
  const online = routers.filter((r) => statuses.get(r.id)?.state === 'online').length
  const addRouter = () => props.onNavigate({ page: 'settings', section: 'routers' })
  return (
    <Page
      title={t('nav.dashboard')}
      actions={
        routers.length > 0 ? (
          <Button icon={<Add20Regular />} onClick={addRouter}>
            {t('routers.add')}
          </Button>
        ) : null
      }
    >
      {routers.length === 0 ? (
        <div className={styles.empty}>
          <Body1>{t('routers.empty')}</Body1>
          <Button appearance="primary" icon={<Add20Regular />} onClick={addRouter}>
            {t('routers.add')}
          </Button>
        </div>
      ) : (
        <section aria-labelledby="dashboard-routers">
          <div className={styles.sectionHead}>
            <Body1Strong as="h2" id="dashboard-routers" className={styles.heading}>
              {t('settings.tabs.routers')}
            </Body1Strong>
            <Body1 className={styles.summary}>{t('routers.summary', { online, total: routers.length })}</Body1>
          </div>
          <div className={styles.grid}>
            {routers.map((r) => (
              <RouterCard key={r.id} router={r} status={statuses.get(r.id)} now={now} />
            ))}
          </div>
        </section>
      )}
    </Page>
  )
}
