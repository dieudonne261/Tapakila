// Aides de test : dossiers temporaires et base migrée sur fichier (WAL ne s'applique pas à :memory:).
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { migrate, openDatabase, type DB } from '../db/database'
import { MIGRATIONS } from '../db/migrations'

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), 'mikrodede-test-'))
}

export function migratedDb(): DB {
  const db = openDatabase(join(tempDir(), 'test.db'))
  migrate(db, MIGRATIONS)
  return db
}
