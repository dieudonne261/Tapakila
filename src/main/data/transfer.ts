// Fichier d'exportation : une copie de la base, qui se rouvre sur un autre PC. Windows chiffre les mots de passe des
// routeurs pour ce PC seulement : dans le fichier, ils sont chiffrés avec le mot de passe du gérant, et repris à sa
// première connexion là-bas.
import Database from 'better-sqlite3'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { renameSync, statSync } from 'node:fs'
import type { ImportSummary } from '../../shared/api'
import { passwordKey } from '../auth/password'
import type { DB } from '../db/database'
import { AppError } from '../errors'
import type { SecretBox } from '../secrets/secret-box'
import { forget } from './requests'

interface Sealed {
  salt: Buffer
  nonce: Buffer
  sealed: Buffer
}
const TAG_BYTES = 16

async function seal(text: string, password: string): Promise<Sealed> {
  const [salt, nonce] = [randomBytes(16), randomBytes(12)]
  const cipher = createCipheriv('aes-256-gcm', await passwordKey(password, salt), nonce)
  return { salt, nonce, sealed: Buffer.concat([cipher.update(text, 'utf8'), cipher.final(), cipher.getAuthTag()]) }
}

/** Mauvais mot de passe ou fichier modifié : lève une erreur. */
async function unseal({ salt, nonce, sealed }: Sealed, password: string): Promise<string> {
  const decipher = createDecipheriv('aes-256-gcm', await passwordKey(password, salt), nonce)
  decipher.setAuthTag(sealed.subarray(-TAG_BYTES))
  return Buffer.concat([decipher.update(sealed.subarray(0, -TAG_BYTES)), decipher.final()]).toString('utf8')
}

const hasTable = (db: DB, name: string): boolean =>
  db.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name) !== undefined

export async function exportData(input: { db: DB; secrets: SecretBox; password: string; path: string }): Promise<void> {
  const { db, secrets, password, path } = input
  // Écrit à côté puis renommé : une clé USB retirée trop tôt ne laisse pas un fichier qui a l'air bon.
  const temp = `${path}.partiel`
  try {
    forget(temp)
    await db.backup(temp)
    const copy = new Database(temp)
    try {
      copy.pragma('journal_mode = DELETE')
      const known: Record<string, string> = {}
      for (const row of copy.prepare('select id, password_enc from routers').all() as { id: number; password_enc: Buffer }[]) {
        try {
          known[row.id] = secrets.decrypt(row.password_enc)
        } catch {
          // Déjà illisible sur ce PC : à ressaisir, ici comme là-bas.
        }
      }
      const { salt, nonce, sealed } = await seal(JSON.stringify(known), password)
      copy.transaction(() => {
        copy.exec('drop table if exists transfer')
        copy.exec(
          'create table transfer (id integer primary key check (id = 1), created_at text not null, salt blob not null, nonce blob not null, sealed blob not null)'
        )
        copy.prepare('insert into transfer values (1, ?, ?, ?, ?)').run(new Date().toISOString(), salt, nonce, sealed)
        copy.exec("update routers set password_enc = x''")
      })()
      // Les anciennes valeurs restaient dans les pages libres du fichier.
      copy.exec('vacuum')
    } finally {
      copy.close()
    }
    renameSync(temp, path)
  } catch (err) {
    try {
      forget(temp)
    } catch {
      // Clé USB retirée : rien à nettoyer.
    }
    throw new AppError('PRINT_SAVE_FAILED', err instanceof Error ? err.message : String(err))
  }
}

/** Ce que contient le fichier choisi ; `latest` : version de base que ce logiciel sait lire. */
export function inspectData(path: string, latest: number): ImportSummary {
  let db: DB | null = null
  try {
    db = new Database(path, { fileMustExist: true })
    if (db.pragma('quick_check', { simple: true }) !== 'ok') throw new AppError('IMPORT_INVALID')
    for (const table of ['users', 'routers', 'settings', 'audit_log']) if (!hasTable(db, table)) throw new AppError('IMPORT_INVALID')
    if ((db.pragma('user_version', { simple: true }) as number) > latest) throw new AppError('IMPORT_NEWER')
    const managerName = db.prepare("select name from users where role = 'gerant' order by id limit 1").pluck().get()
    if (typeof managerName !== 'string') throw new AppError('IMPORT_INVALID')
    const name = db.prepare("select value from settings where key = 'businessName'").pluck().get()
    const count = (table: string): number =>
      hasTable(db!, table) ? (db!.prepare(`select count(*) from ${table}`).pluck().get() as number) : 0
    const exportedAt = hasTable(db, 'transfer') ? (db.prepare('select created_at from transfer').pluck().get() as string) : null
    return {
      businessName: typeof name === 'string' ? String(JSON.parse(name)) : '',
      managerName,
      savedAt: exportedAt ?? statSync(path).mtime.toISOString(),
      routers: count('routers'),
      batches: count('ticket_batches'),
      sales: count('sales')
    }
  } catch (err) {
    throw err instanceof AppError ? err : new AppError('IMPORT_INVALID')
  } finally {
    db?.close()
  }
}

/** Première connexion après une importation : mots de passe rechiffrés pour ce PC. Rend les routeurs concernés. */
export async function adoptPasswords(db: DB, secrets: SecretBox, password: string): Promise<number[]> {
  if (!hasTable(db, 'transfer')) return []
  const known = JSON.parse(await unseal(db.prepare('select salt, nonce, sealed from transfer').get() as Sealed, password)) as Record<string, string>
  const update = db.prepare('update routers set password_enc = ? where id = ?')
  return db.transaction(() => {
    const ids = Object.entries(known).flatMap(([id, plain]) =>
      update.run(secrets.encrypt(plain), Number(id)).changes > 0 ? [Number(id)] : []
    )
    db.exec('drop table transfer')
    return ids
  })()
}
