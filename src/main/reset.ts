// Réinitialisation : Tapakila note la demande, se ferme, et efface au démarrage suivant, avant d'ouvrir la base. Aucun
// service ne travaille donc sur des données en train de disparaître, et un effacement coupé (panne de courant) reprend.
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const REQUEST = 'reinitialiser'
/** Tout ce que Tapakila écrit. Le reste du dossier est à Chromium : fichiers internes, aucune donnée du gérant. */
const FOLDERS = ['data', 'backups', 'logs']

// Un antivirus peut tenir un fichier quelques instants.
const remove = (path: string): void => rmSync(path, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })

export function askErase(dataDir: string): void {
  writeFileSync(join(dataDir, REQUEST), '')
}

/** Efface si c'était demandé. La demande part en dernier : tant qu'un dossier résiste, elle reste. */
export function eraseIfAsked(dataDir: string, erase: (path: string) => void = remove): boolean {
  const request = join(dataDir, REQUEST)
  if (!existsSync(request)) return false
  for (const folder of FOLDERS) erase(join(dataDir, folder))
  rmSync(request)
  return true
}
