import { join } from 'node:path'
import { expect, test } from 'vitest'
import { migratedDb, tempDir } from '../testing/db'
import { migrate, openDatabase } from './database'
import { MIGRATIONS } from './migrations'

test('migrate crée les tables et passe en version 1', () => {
  const db = openDatabase(join(tempDir(), 't.db'))
  expect(migrate(db, MIGRATIONS)).toBe(3)
  const names = db.prepare("select name from sqlite_master where type='table'").pluck().all()
  expect(names).toEqual(expect.arrayContaining(['users', 'routers', 'settings', 'audit_log']))
  expect(db.pragma('journal_mode', { simple: true })).toBe('wal')
  expect(db.pragma('foreign_keys', { simple: true })).toBe(1)
  expect(db.pragma('synchronous', { simple: true })).toBe(2) // FULL
})

test('migrate est idempotent', () => {
  const db = openDatabase(join(tempDir(), 't.db'))
  expect(migrate(db, MIGRATIONS)).toBe(3)
  expect(migrate(db, MIGRATIONS)).toBe(3)
})

test('une migration en échec est annulée entièrement', () => {
  const db = openDatabase(join(tempDir(), 't.db'))
  expect(() => migrate(db, [{ version: 1, sql: 'CREATE TABLE a(x); CREATE TABL oops;' }])).toThrow()
  expect(db.pragma('user_version', { simple: true })).toBe(0)
  expect(db.prepare("select count(*) from sqlite_master where name='a'").pluck().get()).toBe(0)
})

test('refuse une base plus récente que le logiciel', () => {
  const db = openDatabase(join(tempDir(), 't.db'))
  db.pragma('user_version = 5')
  expect(() => migrate(db, MIGRATIONS)).toThrow(/plus récente/)
})

test('les noms de routeurs sont uniques sans tenir compte de la casse', () => {
  const db = migratedDb()
  const ins = db.prepare(
    "insert into routers(name, host, port, username, password_enc) values (?, '1.1.1.1', 8728, 'admin', x'00')"
  )
  ins.run('Cyber')
  expect(() => ins.run('cyber')).toThrow(/UNIQUE/)
})
