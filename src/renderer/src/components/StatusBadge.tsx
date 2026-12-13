import { Badge } from '@fluentui/react-components'
import { ArrowSync12Regular, Checkmark12Regular, Dismiss12Regular } from '@fluentui/react-icons'
import type { ConnState, RouterStatus } from '../../../shared/api'
import { t } from '../../../shared/i18n'

const LOOK = {
  online: { color: 'success', Icon: Checkmark12Regular },
  connecting: { color: 'warning', Icon: ArrowSync12Regular },
  offline: { color: 'danger', Icon: Dismiss12Regular }
} as const satisfies Record<ConnState, unknown>

/** État d'un routeur : toujours avec le texte, jamais la couleur seule. */
export function StatusBadge({ status }: { status: RouterStatus | undefined }) {
  const state: ConnState = status?.state ?? 'connecting'
  const { color, Icon } = LOOK[state]
  return (
    <Badge appearance="tint" color={color} shape="rounded" icon={<Icon />}>
      {t(`routers.status.${state}`)}
    </Badge>
  )
}
