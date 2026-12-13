import {
  Body1,
  Button,
  Caption1,
  Card,
  CardFooter,
  CardHeader,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Subtitle2,
  Text,
  Title2,
  Toast,
  ToastTitle,
  tokens,
  useToastController
} from '@fluentui/react-components'
import { ArrowSync20Regular } from '@fluentui/react-icons'
import type { RouterStatus, RouterView } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { api } from '../api'
import { StatusBadge } from '../components/StatusBadge'
import { useNow } from '../hooks/useNow'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { lastSeenText } from '../routers/router-form'
import { TOASTER_ID } from '../toaster'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: tokens.spacingVerticalM },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start'
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'max-content 1fr',
    columnGap: tokens.spacingHorizontalM,
    rowGap: tokens.spacingVerticalXS,
    margin: 0
  },
  label: { color: tokens.colorNeutralForeground2 },
  value: { margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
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

  const fact = (label: string, value: string) => (
    <>
      <dt className={styles.label}>
        <Caption1>{label}</Caption1>
      </dt>
      <dd className={styles.value}>
        <Text size={200}>{value}</Text>
      </dd>
    </>
  )

  return (
    <Card>
      <CardHeader
        header={<Subtitle2 as="h2">{router.name}</Subtitle2>}
        description={<Caption1>{`${router.host}:${router.port}${router.useTls ? ` · ${t('routers.ssl')}` : ''}`}</Caption1>}
        action={<StatusBadge status={status} />}
      />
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
        <CardFooter>
          <Button icon={<ArrowSync20Regular />} onClick={() => void reconnect()}>
            {t('routers.reconnect')}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}

export function DashboardPage(props: { onAddRouter: () => void }) {
  const styles = useStyles()
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  const now = useNow(5000)
  return (
    <div className={styles.root}>
      <Title2 as="h1">{t('nav.dashboard')}</Title2>
      {routers.length === 0 ? (
        <div className={styles.empty}>
          <Body1>{t('routers.empty')}</Body1>
          <Button appearance="primary" onClick={props.onAddRouter}>
            {t('routers.add')}
          </Button>
        </div>
      ) : (
        <div className={styles.grid}>
          {routers.map((r) => (
            <RouterCard key={r.id} router={r} status={statuses.get(r.id)} now={now} />
          ))}
        </div>
      )}
    </div>
  )
}
