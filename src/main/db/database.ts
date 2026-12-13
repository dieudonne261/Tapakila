import Database from 'better-sqlite3'

export type DB = Database.Database

export interface Migration {
  version: number
  sql: string
}

/** Ouvre la base : WAL + synchronous FULL (aucune corruption ni perte de transaction validée après une coupure). */
export function openDatabase(file: string): DB {
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = FULL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')
  return db
}

/**
 * Applique les migrations manquantes, chacune avec sa mise à jour de `user_version`
 * dans une seule transaction. Renvoie la version atteinte.
 */
export function migrate(db: DB, migrations: Migration[]): number {
  const sorted = [...migrations].sort((a, b) => a.version - b.version)
  const latest = sorted.at(-1)?.version ?? 0
  let current = db.pragma('user_version', { simple: true }) as number
  if (current > latest) {
    throw new Error(`Base de données plus récente que le logiciel (version ${current}, logiciel ${latest}).`)
  }
  for (const migration of sorted) {
    if (migration.version <= current) continue
    db.transaction(() => {
      db.exec(migration.sql)
      db.pragma(`user_version = ${Math.trunc(migration.version)}`)
    })()
    current = migration.version
  }
  return current
}
