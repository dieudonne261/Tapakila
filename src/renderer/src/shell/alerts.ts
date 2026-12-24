// Alertes des routeurs : déduites de leur état, sans React.
import type { RouterStatus, RouterView } from '../../../shared/api'
import { t } from '../../../shared/i18n'

export interface RouterAlert {
  /** Stable tant que l'alerte dure. */
  key: string
  text: string
  /** `false` : visible sur le tableau de bord seulement (routeur déjà éteint au démarrage). */
  notify: boolean
}

export function routerAlerts(
  routers: readonly RouterView[],
  statuses: ReadonlyMap<number, RouterStatus>
): RouterAlert[] {
  return routers.flatMap((router): RouterAlert[] => {
    const status = statuses.get(router.id)
    if (!status) return []
    // Entre deux tentatives, l'état repasse par « Connexion… » : l'erreur gardée montre que l'alerte dure.
    if (status.state !== 'online') {
      if (status.lastError === null) return []
      const text = t('alerts.offline', { router: router.name })
      return [{ key: `offline:${router.id}`, text, notify: status.lastSeenAt !== null }]
    }
    if (!status.health?.highCpu) return []
    return [{ key: `cpu:${router.id}`, text: t('alerts.cpu', { router: router.name, cpu: status.health.cpu }), notify: true }]
  })
}

/** Alertes à annoncer maintenant ; `announced` retient celles qui l'ont déjà été, jusqu'à leur fin. */
export function newAlerts(alerts: readonly RouterAlert[], announced: Set<string>): RouterAlert[] {
  const current = new Set(alerts.map((a) => a.key))
  for (const key of announced) if (!current.has(key)) announced.delete(key)
  const fresh = alerts.filter((a) => !announced.has(a.key))
  for (const a of fresh) announced.add(a.key)
  return fresh.filter((a) => a.notify)
}
