// Dossier des données et nom de la base, avec reprise des données de l'ancien nom du logiciel (MikroDede).
import { existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'

const CURRENT = 'Tapakila'
const LEGACY = 'MikroDede'

/**
 * Dossier des données dans `appData`. Si seules les données de MikroDede existent, le dossier entier est renommé
 * (base, journaux, sauvegardes et clé de chiffrement de Windows, donc mots de passe des routeurs compris).
 * Si le renommage est impossible, l'ancien dossier reste utilisé : rien n'est perdu.
 */
export function resolveDataDir(appData: string): string {
  const current = join(appData, CURRENT)
  const legacy = join(appData, LEGACY)
  if (existsSync(join(current, 'data')) || !existsSync(join(legacy, 'data'))) return current
  if (existsSync(current)) return legacy
  try {
    renameSync(legacy, current)
    return current
  } catch {
    return legacy
  }
}

/** Chemin de la base dans `dir` : `tapakila.db`, repris de `mikrodede.db` (et de ses fichiers -wal, -shm) si besoin. */
export function prepareDatabaseFile(dir: string): string {
  const file = join(dir, 'tapakila.db')
  const legacy = join(dir, 'mikrodede.db')
  if (!existsSync(file) && existsSync(legacy)) {
    for (const suffix of ['-wal', '-shm']) {
      if (existsSync(legacy + suffix)) renameSync(legacy + suffix, file + suffix)
    }
    renameSync(legacy, file)
  }
  return file
}
