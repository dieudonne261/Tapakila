// Coffre de test : brouillage réversible (le chiffré ne contient pas le texte clair). Jamais utilisé en production.
import type { SecretBox } from './secret-box'

const MAGIC = Buffer.from('FAKE1')
const KEY = 0x5a

export function fakeSecretBox(): SecretBox {
  return {
    encrypt(plain) {
      const bytes = Buffer.from(plain, 'utf8').map((b) => b ^ KEY)
      return Buffer.concat([MAGIC, bytes])
    },
    decrypt(blob) {
      if (!blob.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Chiffré illisible')
      return Buffer.from(blob.subarray(MAGIC.length).map((b) => b ^ KEY)).toString('utf8')
    }
  }
}
