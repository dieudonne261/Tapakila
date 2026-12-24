// Dates écrites par RouterOS : « dec/24/2026 » (version 6) ou « 2026-12-24 » (version 7), avec l'heure.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * Heure affichée par le routeur, en millisecondes, sans fuseau : seulement pour comparer deux dates du même routeur.
 * `null` si le texte n'est pas une date complète.
 */
export function parseRouterDate(text: string): number | null {
  const match = /^(?:([a-z]{3})\/(\d{2})\/(\d{4})|(\d{4})-(\d{2})-(\d{2})) (\d{2}):(\d{2}):(\d{2})$/i.exec(text.trim())
  if (!match) return null
  const [, name, oldDay, oldYear, year, month, day, h, m, s] = match
  const monthIndex = name === undefined ? Number(month) - 1 : MONTHS.indexOf(name.toLowerCase())
  if (monthIndex < 0) return null
  return Date.UTC(Number(oldYear ?? year), monthIndex, Number(oldDay ?? day), Number(h), Number(m), Number(s))
}
