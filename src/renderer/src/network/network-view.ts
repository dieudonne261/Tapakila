// Logique sans React de l'écran Réseau.
import type { AccessAddInput, NetworkDevice } from '../../../shared/api'
import { t } from '../../../shared/i18n'
import { AccessAddSchema } from '../../../shared/schemas'
import { matchesSearch } from '../active/active-list'

/** Lignes montrées au plus ; la recherche porte sur toutes. */
export const SHOWN = 200

export function shownRows<T>(rows: readonly T[], search: string, fields: (row: T) => string[]): { rows: T[]; total: number } {
  const found = rows.filter((row) => matchesSearch(search, fields(row)))
  return { rows: found.slice(0, SHOWN), total: found.length }
}

export const deviceLabel = (d: NetworkDevice): string => [d.name, d.address, d.mac].filter((part) => part !== '').join(', ')

/** Appareils sans accès correspondant à la saisie, ou au texte complet d'un appareil déjà choisi. */
export function matchDevices(devices: readonly NetworkDevice[], taken: readonly string[], search: string): NetworkDevice[] {
  const used = new Set(taken)
  return devices.filter((d) => !used.has(d.mac) && matchesSearch(search, [d.name, d.address, d.mac, deviceLabel(d)])).slice(0, SHOWN)
}

export type AccessForm = Pick<AccessAddInput, 'mac' | 'type' | 'name'>

export function checkAccess(
  routerId: number,
  form: AccessForm
): { errors: { mac?: string; name?: string }; input: AccessAddInput | null } {
  const parsed = AccessAddSchema.safeParse({ routerId, ...form })
  if (parsed.success) return { errors: {}, input: parsed.data }
  const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]))
  return {
    input: null,
    errors: {
      ...(fields.has('mac') ? { mac: t('network.add.macRule') } : {}),
      ...(fields.has('name') ? { name: t('network.add.nameRule') } : {})
    }
  }
}
