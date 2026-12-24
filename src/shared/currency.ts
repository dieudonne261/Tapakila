// Devise du commerce et montants saisis, communs à l'interface et au processus principal.
import { t } from './i18n'

/** Proposées au premier lancement ; toute autre écriture est acceptée. */
export const CURRENCIES: readonly string[] = ['Ar', 'FCFA', '€', '$', 'DH', 'DA', 'DT', 'CHF', 'GNF', 'FC', 'KMF', 'Rs']

const WHOLE = new Set([
  'ar', 'mga', 'ariary', 'fcfa', 'f cfa', 'cfa', 'xof', 'xaf', 'gnf', 'fg', 'fc', 'cdf', 'kmf', 'rwf', 'frw', 'bif', 'fbu', 'djf', 'fdj'
])
const MAX_AMOUNT = 1_000_000_000

/** Devise sans centimes en circulation : un montant à virgule y est une faute de frappe. */
export const wholeOnly = (currency: string): boolean => WHOLE.has(currency.trim().toLowerCase())

/** « 1 500 », « 0,50 ». */
export function numberText(amount: number): string {
  return amount.toLocaleString('fr-FR', Number.isInteger(amount) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** « 20 000 », « 20.000 Ar », « 12,50 € » → nombre ; `null` : illisible, trop grand, ou centimes dans une devise qui n'en a pas. */
export function parseAmount(text: string, currency: string): number | null {
  const written = text.trim()
  const unit = currency.trim().toLowerCase()
  const plain = unit !== '' && written.toLowerCase().endsWith(unit) ? written.slice(0, -unit.length).trim() : written
  // Séparateurs de milliers acceptés seulement par groupes de trois chiffres : « 1.5 » n'est pas 15.
  const match = /^(\d+|\d{1,3}(?:[\s.]\d{3})+)(?:[.,](\d{1,2}))?$/.exec(plain)
  if (!match || (match[2] !== undefined && wholeOnly(currency))) return null
  const amount = Number(`${match[1]!.replace(/\D/g, '')}.${match[2] ?? '0'}`)
  return amount <= MAX_AMOUNT ? amount : null
}

/** Ce qui est attendu dans un champ de montant. */
export const amountRule = (currency: string): string => t(wholeOnly(currency) ? 'amounts.whole' : 'amounts.cents')
