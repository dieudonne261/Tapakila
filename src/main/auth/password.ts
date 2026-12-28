import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

// Écart assumé 1 : scrypt intégré à Node/Electron (aucun module natif), résistant en mémoire.
const N = 32768
const R = 8
const P = 3
const SALT_BYTES = 16
const KEY_BYTES = 32
const MAXMEM = 64 * 1024 * 1024

function derive(password: string, salt: Buffer, keyLength: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, keyLength, options, (err, key) => (err ? reject(err) : resolve(key)))
  })
}

/** Clé de chiffrement de 32 octets tirée d'un mot de passe, aussi lente à essayer que le hachage. */
export const passwordKey = (password: string, salt: Buffer): Promise<Buffer> =>
  derive(password, salt, KEY_BYTES, { N, r: R, p: P, maxmem: MAXMEM })

/** Hache au format `scrypt$N$r$p$<sel base64>$<hash base64>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES)
  const key = await derive(password, salt, KEY_BYTES, { N, r: R, p: P, maxmem: MAXMEM })
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$')
}

const STORED = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/

/** Vérifie en temps constant ; un format inconnu ou des paramètres hors bornes renvoient `false`. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const match = STORED.exec(stored)
  if (!match) return false
  const [n, r, p] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const salt = Buffer.from(match[4]!, 'base64')
  const expected = Buffer.from(match[5]!, 'base64')
  // Paramètres plausibles seulement : N puissance de 2 entre 2^14 et 2^20, r et p bornés.
  const plausible =
    n >= 16384 && n <= 1048576 && (n & (n - 1)) === 0 && r >= 1 && r <= 32 && p >= 1 && p <= 16
  if (!plausible || salt.length < 8 || expected.length < 16) return false
  try {
    const key = await derive(password, salt, expected.length, { N: n, r, p, maxmem: 256 * n * r })
    return timingSafeEqual(key, expected)
  } catch {
    return false
  }
}
