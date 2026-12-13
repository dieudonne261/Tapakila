import { expect, test } from 'vitest'
import { createSafeStorageBox } from './secret-box'
import { fakeSecretBox } from './testing'

test('createSafeStorageBox refuse un chiffrement indisponible', () => {
  const ss = {
    isEncryptionAvailable: () => false,
    encryptString: (s: string) => Buffer.from(s),
    decryptString: (b: Buffer) => b.toString()
  }
  expect(() => createSafeStorageBox(ss)).toThrow(/indisponible/)
})

test('createSafeStorageBox délègue à safeStorage', () => {
  const ss = {
    isEncryptionAvailable: () => true,
    encryptString: (s: string) => Buffer.from([...Buffer.from(s)].reverse()),
    decryptString: (b: Buffer) => Buffer.from([...b].reverse()).toString()
  }
  const box = createSafeStorageBox(ss)
  expect(box.decrypt(box.encrypt('p@ss=wörd'))).toBe('p@ss=wörd')
})

test('fakeSecretBox : aller-retour, chiffré sans le texte clair', () => {
  const box = fakeSecretBox()
  const blob = box.encrypt('secret')
  expect(blob.toString('utf8')).not.toContain('secret')
  expect(box.decrypt(blob)).toBe('secret')
  expect(box.decrypt(box.encrypt(''))).toBe('')
  expect(() => box.decrypt(Buffer.from('n/importe/quoi'))).toThrow()
})
