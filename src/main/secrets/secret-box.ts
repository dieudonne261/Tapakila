/** Chiffre les mots de passe des routeurs (jamais stockés ni transmis en clair). */
export interface SecretBox {
  encrypt(plain: string): Buffer
  decrypt(blob: Buffer): string
}

export interface SafeStorageLike {
  isEncryptionAvailable(): boolean
  encryptString(plain: string): Buffer
  decryptString(blob: Buffer): string
}

/** Coffre basé sur `safeStorage` d'Electron (DPAPI du compte Windows). */
export function createSafeStorageBox(ss: SafeStorageLike): SecretBox {
  if (!ss.isEncryptionAvailable()) {
    throw new Error('Chiffrement Windows (safeStorage) indisponible : impossible de protéger les mots de passe des routeurs.')
  }
  return {
    encrypt: (plain) => ss.encryptString(plain),
    decrypt: (blob) => ss.decryptString(blob)
  }
}
