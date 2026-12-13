import { makeStyles, mergeClasses, Text, tokens } from '@fluentui/react-components'
import { ArrowSyncCircle16Filled, CheckmarkCircle16Filled, DismissCircle16Filled } from '@fluentui/react-icons'
import type { ConnState, RouterStatus } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { win } from '../win11'

const useStyles = makeStyles({
  root: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    whiteSpace: 'nowrap'
  },
  icon: { flexShrink: 0 },
  online: { color: win.success },
  connecting: { color: win.caution },
  offline: { color: win.critical }
})

const ICONS = {
  online: CheckmarkCircle16Filled,
  connecting: ArrowSyncCircle16Filled,
  offline: DismissCircle16Filled
} as const satisfies Record<ConnState, unknown>

/** État d'un routeur à la manière de Paramètres : icône d'état colorée suivie du texte, jamais la couleur seule. */
export function StatusText(props: { status: RouterStatus | undefined; className?: string }) {
  const styles = useStyles()
  const state: ConnState = props.status?.state ?? 'connecting'
  const Icon = ICONS[state]
  return (
    <span className={mergeClasses(styles.root, props.className)}>
      <Icon aria-hidden className={mergeClasses(styles.icon, styles[state])} />
      <Text>{t(`routers.status.${state}`)}</Text>
    </span>
  )
}
