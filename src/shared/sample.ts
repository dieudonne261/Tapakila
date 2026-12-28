// Boutique d'exemple de la visite guidée : tarifs et codes, communs à l'écran et à l'aperçu avant impression.
import { wholeOnly } from './currency'

export interface SampleTariff {
  name: string
  rateLimit: string
  validity: string
  price: number
  /** Part des ventes. */
  share: number
}

/** Prix plausibles dans la devise du commerce : 500 Ar, ou 0,50 €. */
export function sampleTariffs(currency: string): readonly SampleTariff[] {
  const [hour, three, day, week] = wholeOnly(currency) ? [500, 1000, 2000, 10_000] : [0.5, 1, 2, 8]
  return [
    { name: '1-Heure', rateLimit: '1M/2M', validity: '1h', price: hour!, share: 0.45 },
    { name: '3-Heures', rateLimit: '1M/2M', validity: '3h', price: three!, share: 0.3 },
    { name: '1-Jour', rateLimit: '1M/3M', validity: '1d', price: day!, share: 0.2 },
    { name: '7-Jours', rateLimit: '2M/4M', validity: '7d', price: week!, share: 0.05 }
  ]
}

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'

/** Tirage toujours le même pour une même graine : la boutique d'exemple ne change pas d'une lecture à l'autre. */
export function sampleRandom(seed: number): () => number {
  let state = (seed % 2147483646) + 1
  return () => (state = (state * 48271) % 2147483647) / 2147483647
}

export function sampleCode(random: () => number): string {
  return Array.from({ length: 6 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('')
}

export const SAMPLE_WIFI = { wifiName: 'Mon WiFi', loginAddress: 'monwifi.net' } as const
/** Lot montré par l'aperçu : 90 tickets d'une heure. */
export const SAMPLE_BATCH = { quantity: 90, seed: 90 } as const
