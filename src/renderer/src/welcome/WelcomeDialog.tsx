import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { Checkmark16Regular } from '@fluentui/react-icons'
import { useCallback, useEffect, useState } from 'react'
import type { ProfileView, RouterView, UiSettings } from '../../../shared/api'
import { wholeOnly } from '../../../shared/currency'
import { longDuration, priceText } from '../../../shared/format'
import { t } from '../../../shared/i18n'
import type { Result } from '../../../shared/result'
import { api } from '../api'
import { useBatches } from '../hooks/useBatches'
import { useIdentity } from '../hooks/useIdentity'
import { usePolling } from '../hooks/usePolling'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { useSelectedRouter } from '../hooks/useSelectedRouter'
import type { Navigate } from '../shell/routes'
import { win } from '../win11'
import { SheetDialog } from './SheetDialog'
import { TicketSheet, type TicketZone } from './TicketSheet'
import { useLogo } from './useLogo'
import { firstBatch, firstTariff, welcomeStep } from './welcome-steps'

/** Le tarif créé sur le routeur est remarqué en quelques secondes. */
const PROFILES_MS = 4000
const STEPS = ['router', 'tariff', 'codes'] as const
/** Ce que chaque étape écrit sur le ticket. */
const ZONES: readonly (readonly TicketZone[])[] = [['wifi'], ['duration', 'price'], ['code']]

const useStyles = makeStyles({
  steps: { listStyleType: 'none', margin: '24px 0', padding: 0 },
  step: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '28px minmax(0, 1fr)',
    columnGap: '14px',
    paddingBottom: '18px',
    // Trait qui relie une étape à la suivante.
    ':not(:last-child)::before': {
      content: '""',
      position: 'absolute',
      left: '13px',
      top: '28px',
      bottom: 0,
      width: '1px',
      backgroundColor: win.cardStroke
    }
  },
  number: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    border: `1px solid ${win.cardStroke}`,
    color: win.textSecondary,
    fontWeight: tokens.fontWeightSemibold
  },
  filled: {
    backgroundColor: tokens.colorBrandBackground,
    border: `1px solid ${tokens.colorBrandBackground}`,
    color: tokens.colorNeutralForegroundOnBrand
  },
  name: { display: 'block', fontWeight: tokens.fontWeightSemibold },
  secondary: { color: win.textSecondary }
})

interface GuideProps {
  settings: UiSettings
  onNavigate: Navigate
  /** Terminée ou remise à plus tard : elle ne revient plus. */
  onFinish: () => void
}

/** Bienvenue : part vers la page de chaque étape, puis revient quand l'étape est faite. */
export function WelcomeGuide(props: GuideProps) {
  const [ready, setReady] = useState(false)
  const { router, routers } = useSelectedRouter()
  // Avant la première lecture, un PC qui a déjà un routeur montrerait un instant l'étape 1.
  useEffect(() => {
    let alive = true
    void api.routers.list().then((res) => alive && setReady(res.ok))
    return () => {
      alive = false
    }
  }, [])
  if (!ready || (routers.length > 0 && !router)) return null
  return <Steps key={router?.id ?? 0} {...props} router={router} />
}

function Steps(props: GuideProps & { router: RouterView | undefined }) {
  const styles = useStyles()
  const { settings, router, onNavigate, onFinish } = props
  const { managerName } = useIdentity()
  const logo = useLogo()
  const statuses = useRouterStatuses()
  const routerId = router?.id ?? null
  const online = routerId !== null && statuses.get(routerId)?.state === 'online'
  const { batches } = useBatches(routerId)
  const batch = firstBatch(batches)
  const load = useCallback(
    async (): Promise<Result<ProfileView[]>> =>
      routerId === null ? { ok: true, value: [] } : api.profiles.list({ routerId }),
    [routerId]
  )
  const { data: profiles } = usePolling(load, { enabled: online, live: online && batch === undefined, intervalMs: PROFILES_MS })
  const profile = firstTariff(profiles)
  const { order, done, action, route } = welcomeStep({ router, profile, batch })

  const code = useFirstCode(batch?.id ?? null)
  const away = useAway(order)

  if (away.hidden) return null

  const sample = wholeOnly(settings.currency) ? 500 : 0.5
  const tariff = batch ?? profile
  const duration = tariff === undefined ? t('welcome.sample.duration') : tariff.validity === '' ? t('print.sheet.unlimited') : longDuration(tariff.validity)

  function go(): void {
    if (action === 'print') onFinish()
    else away.leave()
    onNavigate(route)
  }

  return (
    <SheetDialog
      title={t('welcome.title', { name: managerName })}
      subtitle={t(`welcome.left.${action}`)}
      left={
        <TicketSheet
          businessName={settings.businessName}
          logo={logo}
          contact={settings.ticketContact}
          wifiName={router?.wifiName || t('welcome.sample.wifi')}
          loginAddress={router?.loginAddress || t('welcome.sample.address')}
          code={code ?? t('welcome.sample.code')}
          duration={duration}
          price={priceText(tariff?.price ?? sample, router?.currency ?? settings.currency)}
          empty={ZONES.slice(done).flat()}
          next={ZONES[done] ?? []}
        />
      }
      onClose={onFinish}
      closeLabel={t('welcome.later')}
      action={{ label: t(`welcome.actions.${action}`), onClick: go }}
    >
      <ol className={styles.steps}>
        {STEPS.map((step, i) => (
          <li key={step} className={styles.step} aria-current={i === done ? 'step' : undefined}>
            <span className={mergeClasses(styles.number, i <= done && styles.filled)}>
              {i < done ? <Checkmark16Regular aria-label={t('welcome.done')} /> : i + 1}
            </span>
            <span>
              <span className={mergeClasses(styles.name, i > done && styles.secondary)}>{t(`welcome.steps.${step}.title`)}</span>
              <span className={styles.secondary}>{t(`welcome.steps.${step}.text`)}</span>
            </span>
          </li>
        ))}
      </ol>
    </SheetDialog>
  )
}

/** Premier code du lot, pour montrer un vrai ticket. */
function useFirstCode(batchId: number | null): string | null {
  const [code, setCode] = useState<string | null>(null)
  useEffect(() => {
    if (batchId === null) return
    let alive = true
    void api.tickets.codes({ id: batchId }).then((res) => {
      if (alive && res.ok) setCode(res.value.find((ticket) => ticket.state === 'created')?.code ?? null)
    })
    return () => {
      alive = false
    }
  }, [batchId])
  return code
}

/** Étape où le gérant est parti travailler. Hors du composant : ajouter un routeur ou verrouiller ne l'oublie pas. */
let leftAt: number | null = null

/** La fenêtre s'efface pendant qu'une étape se fait, et revient une fois l'étape faite et tout dialogue fermé. */
function useAway(order: number): { hidden: boolean; leave: () => void } {
  const [hidden, setHidden] = useState(leftAt !== null)
  useEffect(() => {
    if (!hidden || leftAt === null || order <= leftAt) return
    const back = (): void => {
      if (document.querySelector('[role=dialog], [role=alertdialog]')) return
      leftAt = null
      setHidden(false)
    }
    const timer = setInterval(back, 600)
    return () => clearInterval(timer)
  }, [hidden, order])
  return {
    hidden,
    leave: () => {
      leftAt = order
      setHidden(true)
    }
  }
}
