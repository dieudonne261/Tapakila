// Adresses MAC et IP, telles que RouterOS les écrit.

/** « A4:5E:60:0C:1B:00 », quelle que soit l'écriture ; `null` : pas l'adresse d'un appareil. */
export function normalMac(text: string): string | null {
  const digits = text.trim().replace(/[:.-]/g, '').toUpperCase()
  if (!/^[0-9A-F]{12}$/.test(digits) || /^(?:0{12}|F{12})$/.test(digits)) return null
  return digits.match(/../g)!.join(':')
}

function ipNumber(text: string): number | null {
  const parts = text.split('.')
  if (parts.length !== 4 || !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return null
  return parts.reduce((sum, part) => sum * 256 + Number(part), 0)
}

export const isIp = (text: string): boolean => ipNumber(text) !== null

/** `range` : une adresse, « a-b » ou « a/24 ». */
export function addressIn(address: string, range: string): boolean {
  const ip = ipNumber(address)
  const [start = '', bits] = range.split('/')
  if (bits !== undefined) {
    const from = ipNumber(start)
    if (ip === null || from === null || !/^\d{1,2}$/.test(bits) || Number(bits) > 32) return false
    const size = 2 ** (32 - Number(bits))
    return Math.floor(ip / size) === Math.floor(from / size)
  }
  const [first = '', last = first] = range.split('-')
  const [from, to] = [ipNumber(first), ipNumber(last)]
  return ip !== null && from !== null && to !== null && ip >= from && ip <= to
}

/** Ordre des adresses IP : 10.0.0.9 avant 10.0.0.10. */
export const byAddress = (a: string, b: string): number => (ipNumber(a) ?? Infinity) - (ipNumber(b) ?? Infinity) || a.localeCompare(b)
