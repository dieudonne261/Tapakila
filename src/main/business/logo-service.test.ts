import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import { migrate, openDatabase, type DB } from '../db/database'
import { MIGRATIONS } from '../db/migrations'
import { SettingsService } from '../settings/settings-service'
import { migratedDb, tempDir } from '../testing/db'
import { LogoService } from './logo-service'

const LEGACY = Buffer.from('logo Dede Services')
let pick: ReturnType<typeof vi.fn<() => Promise<Uint8Array | null>>>
const service = (db: DB): LogoService =>
  new LogoService({ db, legacy: () => LEGACY, pick, toPng: (image) => (image.length < 3 ? null : Buffer.concat([Buffer.from('PNG'), image])) })

beforeEach(() => {
  pick = vi.fn<() => Promise<Uint8Array | null>>(async () => null)
})

test('nouveau commerce : aucun logo, puis choisi, gardé, remplacé et retiré', async () => {
  const db = migratedDb()
  const logo = service(db)
  expect([logo.png(), logo.url()]).toEqual([null, null])
  pick.mockResolvedValueOnce(Buffer.from('image'))
  expect(await logo.choose()).toBe(`data:image/png;base64,${Buffer.from('PNGimage').toString('base64')}`)
  expect(service(db).png()?.toString()).toBe('PNGimage')
  pick.mockResolvedValueOnce(Buffer.from('autre'))
  await logo.choose()
  expect(logo.png()?.toString()).toBe('PNGautre')
  logo.remove()
  expect(service(db).png()).toBeNull()
})

test('choix annulé ou image illisible : le logo en place reste', async () => {
  const logo = service(migratedDb())
  pick.mockResolvedValueOnce(Buffer.from('image'))
  const before = await logo.choose()
  expect(await logo.choose()).toBe(before)
  pick.mockResolvedValueOnce(Buffer.from('x'))
  await expect(logo.choose()).rejects.toMatchObject({ code: 'LOGO_INVALID' })
  expect(logo.url()).toBe(before)
})

/** Base d'un PC resté en version 0.2.0. */
function oldDb(withAccount: boolean): DB {
  const db = openDatabase(join(tempDir(), 'old.db'))
  migrate(db, MIGRATIONS.slice(0, 6))
  if (withAccount) db.exec("insert into users(name, password_hash) values ('Gérant', 'x')")
  return db
}

test('PC déjà installé : nom, logo, devise et caisse ouverte gardés', () => {
  const db = oldDb(true)
  db.exec("insert into cash_sessions(opened_at, opening_float, carried, after_sale_id) values ('2026-12-24T05:00:00.000Z', 20000, 0, 0)")
  migrate(db, MIGRATIONS)
  expect(new SettingsService(db).get()).toMatchObject({ businessName: 'Dede Services', currency: 'Ar', seenVersion: '0.2.0' })
  expect(db.prepare('select currency, opening_float as float from cash_sessions').get()).toEqual({ currency: 'Ar', float: 20000 })
  expect(service(db).png()).toEqual(LEGACY)
  // Retiré par le gérant : il ne revient pas.
  service(db).remove()
  expect(service(db).png()).toBeNull()
})

test('PC déjà installé avec son propre nom : il le garde', () => {
  const db = oldDb(true)
  db.exec(`insert into settings(key, value) values ('businessName', '"Cyber Soa"')`)
  migrate(db, MIGRATIONS)
  expect(new SettingsService(db).get().businessName).toBe('Cyber Soa')
})

test('installé mais jamais utilisé : traité comme un nouveau commerce', () => {
  const db = oldDb(false)
  migrate(db, MIGRATIONS)
  expect(new SettingsService(db).get()).toMatchObject({ businessName: '', currency: '', seenVersion: '' })
  expect(service(db).png()).toBeNull()
})
