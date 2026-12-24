// Durées écrites comme dans RouterOS : 30m, 1d, 1w2d, 2h30m.
const PATTERN = /^(?:(\d{1,5})w)?(?:(\d{1,5})d)?(?:(\d{1,5})h)?(?:(\d{1,5})m)?(?:(\d{1,6})s)?$/
const UNIT_SECONDS = [604800, 86400, 3600, 60, 1]

/** Durée en secondes ; `null` si elle est vide, nulle ou écrite autrement. */
export function durationSeconds(text: string): number | null {
  const match = PATTERN.exec(text.trim().toLowerCase())
  if (!match) return null
  const total = UNIT_SECONDS.reduce((sum, unit, i) => sum + Number(match[i + 1] ?? 0) * unit, 0)
  return total > 0 ? total : null
}
