import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { DB } from './database'

const BACKUP_FILE = /^mikrodede-\d{4}-\d{2}-\d{2}\.db$/

function backupFileName(now: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `mikrodede-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.db`
}

/**
 * Sauvegarde du jour (date locale) si elle n'existe pas encore, puis ne garde que les `keep`
 * plus récentes. Renvoie le chemin créé, ou null si la sauvegarde du jour existait déjà.
 */
export async function runDailyBackup(db: DB, dir: string, now: Date, keep = 7): Promise<string | null> {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, backupFileName(now))
  if (existsSync(path)) return null
  await db.backup(path)
  const backups = readdirSync(dir)
    .filter((name) => BACKUP_FILE.test(name))
    .sort()
  for (const old of backups.slice(0, Math.max(0, backups.length - keep))) rmSync(join(dir, old))
  return path
}
