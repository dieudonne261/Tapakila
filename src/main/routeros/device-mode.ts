// Mode de l'appareil (RouterOS 7) : sur un routeur maison neuf, MikroTik coupe d'origine le hotspot et les tâches
// planifiées. Une tâche ajoutée est alors créée désactivée, sans erreur : les tickets n'expireraient jamais.
import { AppError } from '../errors'
import type { Row } from './client'

const FEATURES = ['hotspot', 'scheduler'] as const
export type DeviceFeature = (typeof FEATURES)[number]

/** Fonctions nécessaires à Tapakila que ce routeur bloque ; aucune si le menu n'existe pas (RouterOS 6). */
export async function blockedFeatures(run: (command: string) => Promise<Row[]>): Promise<DeviceFeature[]> {
  try {
    const [mode] = await run('/system/device-mode/print')
    return FEATURES.filter((feature) => ['no', 'false'].includes(mode?.[feature] ?? ''))
  } catch (err) {
    if (err instanceof AppError && err.code === 'ROUTER_TRAP') return []
    throw err
  }
}

/** À taper dans Winbox, puis à confirmer en coupant le courant du routeur. */
export const unlockCommand = (features: readonly DeviceFeature[]): string =>
  `/system/device-mode/update ${features.map((feature) => `${feature}=yes`).join(' ')}`

export const deviceModeError = (features: readonly DeviceFeature[] = FEATURES): AppError =>
  new AppError('ROUTER_DEVICE_MODE', unlockCommand(features))
