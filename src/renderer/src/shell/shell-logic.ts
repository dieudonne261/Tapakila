// Logique sans React de la coquille : raccourcis, préférences de disposition, résumé des routeurs.
import type { RouterStatus, RouterView } from '../../../shared/api'

export type ShellAction = 'toggleNav' | 'lock' | 'settings'

interface KeyLike {
  key: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
}

/** Raccourcis globaux, repris de VS Code : Ctrl+B (menu latéral), Ctrl+, (réglages), plus Ctrl+L (verrouiller). */
export function shortcutAction(e: KeyLike): ShellAction | null {
  if (!e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return null
  switch (e.key.toLowerCase()) {
    case 'b':
      return 'toggleNav'
    case 'l':
      return 'lock'
    case ',':
      return 'settings'
    default:
      return null
  }
}

/** Préférence booléenne lue dans localStorage ; valeur par défaut si absente ou illisible. */
export function readFlag(raw: string | null, fallback: boolean): boolean {
  if (raw === 'true') return true
  if (raw === 'false') return false
  return fallback
}

export function routerSummary(
  routers: readonly RouterView[],
  statuses: ReadonlyMap<number, RouterStatus>
): { total: number; online: number; offline: number } {
  let online = 0
  let offline = 0
  for (const r of routers) {
    const state = statuses.get(r.id)?.state
    if (state === 'online') online += 1
    else if (state === 'offline') offline += 1
  }
  return { total: routers.length, online, offline }
}
