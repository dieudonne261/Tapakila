// Nouveautés montrées une fois après une mise à jour. Une version sans entrée ne montre rien.
import type { MessageKey } from '../../../shared/i18n'
import type { Route } from '../shell/routes'
import type { TicketZone } from './TicketSheet'

export interface News {
  version: string
  /** Quatre au plus. `zone` : ce qu'elle change sur le ticket, quand elle le change. */
  items: readonly { zone?: TicketZone; title: MessageKey; text: MessageKey }[]
  /** Ce qu'il y a de plus utile à faire tout de suite. */
  action: { label: MessageKey; route: Route }
}

/** De la plus récente à la plus ancienne. */
export const NEWS: readonly News[] = [
  {
    version: '0.3.1',
    items: [
      { zone: 'logo', title: 'news.v031.logo', text: 'news.v031.logoText' },
      { zone: 'duration', title: 'news.v031.duration', text: 'news.v031.durationText' },
      { title: 'news.v031.guide', text: 'news.v031.guideText' },
      { title: 'news.v031.data', text: 'news.v031.dataText' }
    ],
    action: { label: 'news.v031.action', route: { page: 'settings', section: 'business' } }
  }
]

/** « 0.10.2 » → 10002 ; `null` : ce n'est pas une version. */
function rank(version: string): number | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)
  return match ? Number(match[1]) * 1e6 + Number(match[2]) * 1e3 + Number(match[3]) : null
}

/** Nouveautés à montrer dans la version `current`, quand celles de `seen` l'ont déjà été. */
export function newsSince(seen: string, current: string): News | null {
  const [from, to] = [rank(seen), rank(current)]
  if (from === null || to === null) return null
  return NEWS.find((news) => (rank(news.version) ?? 0) > from && (rank(news.version) ?? 0) <= to) ?? null
}
