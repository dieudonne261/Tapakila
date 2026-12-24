// Logique sans React de l'écran Connectés : recherche, filtre, durées.
import type { ActiveClient } from '../../../shared/api'
import { t } from '../../../shared/i18n'

/** Les deux plus grandes unités : « 3 j 4 h », « 2 h 14 min », « 45 s ». */
export function shortDuration(seconds: number): string {
  const units = [
    ['d', 86400],
    ['h', 3600],
    ['m', 60],
    ['s', 1]
  ] as const
  const first = units.findIndex(([, size]) => seconds >= size)
  if (first < 0) return t('profiles.short.s', { n: 0 })
  const parts: string[] = []
  let rest = Math.floor(seconds)
  for (const [unit, size] of units.slice(first, first + 2)) {
    const n = Math.floor(rest / size)
    rest -= n * size
    if (n > 0) parts.push(t(`profiles.short.${unit}`, { n }))
  }
  return parts.join(' ')
}

export function timeLeftText(seconds: number | null): string {
  if (seconds === null) return t('active.noEnd')
  return seconds === 0 ? t('active.ended') : shortDuration(seconds)
}

/** Tri par temps restant : ce qui finit bientôt d'abord, « sans fin » à la fin. */
export const byTimeLeft = (a: { timeLeft: number | null }, b: { timeLeft: number | null }): number =>
  a.timeLeft === b.timeLeft ? 0 : a.timeLeft === null ? 1 : b.timeLeft === null ? -1 : a.timeLeft - b.timeLeft

const plain = (text: string): string => text.toLowerCase().replace(/[\s:-]/g, '')

/** Recherche dans chaque champ ; une adresse MAC se tape avec ou sans séparateurs. */
export function matchesSearch(search: string, fields: readonly string[]): boolean {
  const wanted = plain(search)
  return wanted === '' || fields.some((field) => plain(field).includes(wanted))
}

export function filterClients(clients: readonly ActiveClient[], search: string, profile: string): ActiveClient[] {
  return clients.filter(
    (c) => (profile === '' || c.profile === profile) && matchesSearch(search, [c.user, c.address, c.mac])
  )
}

export function profilesOf(clients: readonly ActiveClient[]): string[] {
  const names = new Set(clients.map((c) => c.profile).filter((p) => p !== null))
  return [...names].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
}
