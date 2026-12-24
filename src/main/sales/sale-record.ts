import { parseRouterDate } from '../../shared/router-time'

const SEPARATOR = '-|-'
/** Avant : horloge perdue après une coupure (RouterOS repart de 1970). */
const FIRST_YEAR = Date.UTC(2015, 0, 1)
const DAY_MS = 86_400_000

export interface SaleRecord {
  record: string
  code: string
  price: number
  profile: string
  /** Commentaire du ticket avant sa première connexion : celui de son lot. */
  note: string
  soldAt: string
  clockLost: boolean
}

interface Parsed extends Omit<SaleRecord, 'soldAt' | 'clockLost'> {
  at: number | null
}

/** `date-|-heure-|-code-|-prix-|-ip-|-mac-|-validité-|-profil-|-commentaire`, écrit par Mikhmon et par nos profils. */
function parse(record: string): Parsed | null {
  const parts = record.split(SEPARATOR)
  const [date = '', time = '', code = '', price = '', , , , profile = '', ...note] = parts
  if (parts.length < 8 || code === '' || !/^\d+(\.\d+)?$/.test(price)) return null
  return { record, code, price: Number(price), profile, note: note.join(SEPARATOR), at: parseRouterDate(`${date} ${time}`) }
}

/**
 * Ventes d'une lecture, dans l'ordre du routeur. Une date impossible prend celle de la vente précédente, sinon de la
 * suivante, et à défaut l'heure de lecture : la vente n'est ni perdue, ni ajoutée d'office à la journée en cours.
 */
export function readSales(records: readonly string[], now: string): { sales: SaleRecord[]; ignored: number } {
  const nowMs = Date.parse(`${now}Z`)
  const parsed = records.map(parse).filter((p) => p !== null)
  const valid = (p: Parsed): boolean => p.at !== null && p.at >= FIRST_YEAR && p.at <= nowMs + DAY_MS
  let near = parsed.find(valid)?.at ?? nowMs
  const sales = parsed.map(({ at, ...sale }): SaleRecord => {
    const clockLost = !valid({ ...sale, at })
    if (!clockLost) near = at!
    return { ...sale, soldAt: new Date(near).toISOString().slice(0, 19), clockLost }
  })
  return { sales, ignored: records.length - parsed.length }
}
