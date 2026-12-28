// Réinitialisation et importation : Tapakila note la demande, se ferme, et l'exécute au démarrage suivant, avant d'ouvrir
// la base. Aucun service ne travaille donc sur des données en train de changer, et un travail coupé (panne de courant)
// reprend.
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ERASE = 'reinitialiser'
/** Base à mettre en place. Le nom d'attente sert tant que le gérant n'a pas confirmé. */
const IMPORT = 'a-importer.db'
const WAITING = 'a-importer.attente.db'
/** Tout ce que Tapakila écrit. Le reste du dossier est à Chromium : fichiers internes, aucune donnée du gérant. */
const OWNED = ['data', 'backups', 'logs', IMPORT, WAITING]

// Un antivirus peut tenir un fichier quelques instants.
const remove = (path: string): void => rmSync(path, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })

export function askErase(dataDir: string): void {
  writeFileSync(join(dataDir, ERASE), '')
}

/** Efface si c'était demandé. La demande part en dernier : tant qu'un dossier résiste, elle reste. */
export function eraseIfAsked(dataDir: string, erase: (path: string) => void = remove): boolean {
  const request = join(dataDir, ERASE)
  if (!existsSync(request)) return false
  for (const name of OWNED) erase(join(dataDir, name))
  rmSync(request)
  return true
}

/** Place où copier la base choisie, le temps que le gérant confirme. */
export const waitingFile = (dataDir: string): string => join(dataDir, WAITING)

/** Fichiers que SQLite pose à côté d'une base qu'il a ouverte. */
export function forget(file: string): void {
  for (const suffix of ['', '-wal', '-shm']) remove(file + suffix)
}

export function askImport(dataDir: string): void {
  renameSync(join(dataDir, WAITING), join(dataDir, IMPORT))
}

/** Met en place la base demandée. Elle quitte sa place en dernier : coupé avant, tout recommence. */
export function importIfAsked(dataDir: string): boolean {
  forget(join(dataDir, WAITING))
  const request = join(dataDir, IMPORT)
  if (!existsSync(request)) return false
  const data = join(dataDir, 'data')
  remove(data)
  mkdirSync(data, { recursive: true })
  renameSync(request, join(data, 'tapakila.db'))
  return true
}
