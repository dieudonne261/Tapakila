import { Body1, Button, makeStyles, MessageBar, MessageBarActions, MessageBarBody, tokens } from '@fluentui/react-components'
import { Add20Regular, ArrowClockwise20Regular } from '@fluentui/react-icons'
import { useEffect } from 'react'
import type { RouterStatus, RouterView } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { api } from '../api'
import { useNow } from '../hooks/useNow'
import { lastSeenText } from '../routers/router-form'
import type { Navigate } from '../shell/routes'
import { win } from '../win11'
import { Page } from './Page'

// Parties communes des pages qui lisent en direct le routeur choisi (Connectés, Réseau).

const useStyles = makeStyles({
  empty: {
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    color: win.textSecondary,
    textAlign: 'center'
  },
  refresh: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, color: win.textSecondary }
})

export function EmptyList({ text }: { text: string }) {
  return <Body1 className={useStyles().empty}>{text}</Body1>
}

/** Aucun routeur enregistré : proposer d'en ajouter un. */
export function NoRouterPage(props: { title: string; onNavigate: Navigate }) {
  return (
    <Page
      title={props.title}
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
      <EmptyList text={t('routers.empty')} />
    </Page>
  )
}

/** À part : seul ce texte change chaque seconde, pas les tableaux. */
function UpdatedAt({ at }: { at: string | null }) {
  const now = useNow(1000)
  return at ? <Body1>{t('active.updated', { when: lastSeenText(at, now) })}</Body1> : null
}

/** Heure de la dernière lecture et bouton Actualiser (F5). `onRefresh` doit être stable. */
export function RefreshActions(props: { at: string | null; online: boolean; onRefresh: () => Promise<unknown> }) {
  const styles = useStyles()
  const { onRefresh } = props
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'F5' || e.ctrlKey || e.altKey || e.shiftKey) return
      e.preventDefault()
      void onRefresh()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onRefresh])
  return (
    <div className={styles.refresh}>
      <UpdatedAt at={props.at} />
      <Button
        icon={<ArrowClockwise20Regular />}
        title={t('active.refreshShortcut')}
        disabled={!props.online}
        onClick={() => void onRefresh()}
      >
        {t('active.refresh')}
      </Button>
    </div>
  )
}

/** Routeur hors ligne ou en cours de connexion, sinon dernière erreur de lecture. */
export function RouterMessages(props: {
  router: RouterView
  status: RouterStatus | undefined
  error: string | null
  /** Remplace « voici la dernière liste reçue ». */
  offline?: string
}) {
  const { router, status, error } = props
  if (status && status.state !== 'online') {
    return (
      <MessageBar intent="warning">
        <MessageBarBody>
          {status.state === 'connecting'
            ? t('profiles.connecting', { router: router.name })
            : (props.offline ?? t('active.offline', { router: router.name }))}
        </MessageBarBody>
        {status.state === 'offline' ? (
          <MessageBarActions>
            <Button size="medium" onClick={() => void api.routers.reconnect({ id: router.id })}>
              {t('routers.reconnect')}
            </Button>
          </MessageBarActions>
        ) : null}
      </MessageBar>
    )
  }
  return status && error ? (
    <MessageBar intent="error" layout="multiline">
      <MessageBarBody>{error}</MessageBarBody>
    </MessageBar>
  ) : null
}
