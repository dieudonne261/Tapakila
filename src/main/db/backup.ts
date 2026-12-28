import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { DB } from './database'

// Sauvegardes Tapakila, et celles faites sous l'ancien nom (MikroDede), comptées ensemble.
const BACKUP_FILE = /^(?:tapakila|mikrodede)-(\d{4}-\d{2}-\d{2})\.db$/

export function backupFileName(now: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `tapakila-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.db`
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
  // Tri par date (et non par nom) : les deux préfixes se mélangent.
  const backups = readdirSync(dir)
    .map((name) => ({ name, date: BACKUP_FILE.exec(name)?.[1] }))
    .filter((b): b is { name: string; date: string } => b.date !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((b) => b.name)
  for (const old of backups.slice(0, Math.max(0, backups.length - keep))) rmSync(join(dir, old))
  return path
}
