import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import { hashPassword } from '../auth/password'
import { openDatabase, type DB } from '../db/database'
import { MIGRATIONS } from '../db/migrations'
import type { SecretBox } from '../secrets/secret-box'
import { migratedDb, tempDir } from '../testing/db'
import { adoptPasswords, exportData, inspectData } from './transfer'

vi.setConfig({ testTimeout: 30_000 })
const LATEST = MIGRATIONS.at(-1)!.version

/** Coffre d'un PC : ce qu'il ferme, un autre ne l'ouvre pas. */
const box = (pc: string): SecretBox => ({
  encrypt: (plain) => Buffer.from(`${pc}:${plain}`),
  decrypt: (blob) => {
    const text = blob.toString()
    if (!text.startsWith(`${pc}:`)) throw new Error('autre PC')
    return text.slice(pc.length + 1)
  }
})
const [here, there] = [box('ici'), box('ailleurs')]

let db: DB
beforeEach(async () => {
  db = migratedDb()
  db.prepare("insert into users(name, password_hash, role) values ('Soa', ?, 'gerant')").run(await hashPassword('motdepasse12'))
  db.prepare("insert into settings(key, value) values ('businessName', '\"Cyber Soa\"')").run()
  const router = db.prepare("insert into routers(name, host, port, use_tls, username, password_enc, hotspot_name, currency) values (?, 'h', 8728, 0, 'u', ?, '', 'Ar')")
  router.run('Centre', here.encrypt('secret-du-centre'))
  router.run('Plage', here.encrypt(''))
})

const passwords = (base: DB, secrets: SecretBox): string[] =>
  (base.prepare('select password_enc from routers order by id').pluck().all() as Buffer[]).map((blob) => secrets.decrypt(blob))

test('exporté ici, importé ailleurs : tout revient, mots de passe des routeurs compris', async () => {
  const path = join(tempDir(), 'mes-donnees.tapakila')
  await exportData({ db, secrets: here, password: 'motdepasse12', path })
  expect(inspectData(path, LATEST)).toMatchObject({ businessName: 'Cyber Soa', managerName: 'Soa', routers: 2, sales: 0, batches: 0 })

  const other = openDatabase(path)
  expect(await adoptPasswords(other, there, 'motdepasse12')).toEqual([1, 2])
  expect(passwords(other, there)).toEqual(['secret-du-centre', ''])
  // Une seule fois : la table de transport a disparu.
  expect(await adoptPasswords(other, there, 'motdepasse12')).toEqual([])
  other.close()
  // La base d'ici n'a pas bougé.
  expect(passwords(db, here)).toEqual(['secret-du-centre', ''])
})

test('les mots de passe des routeurs ne sont pas lisibles dans le fichier', async () => {
  const path = join(tempDir(), 'mes-donnees.tapakila')
  await exportData({ db, secrets: here, password: 'motdepasse12', path })
  const bytes = readFileSync(path)
  expect(bytes.includes('secret-du-centre')).toBe(false)
  expect(bytes.includes('ici:')).toBe(false)
  const other = openDatabase(path)
  await expect(adoptPasswords(other, there, 'un-autre-mdp')).rejects.toThrow()
  other.close()
})

test('sauvegarde du jour (.db) : acceptée, sans mots de passe à reprendre', async () => {
  const path = join(tempDir(), 'tapakila-2026-12-23.db')
  await db.backup(path)
  expect(inspectData(path, LATEST)).toMatchObject({ businessName: 'Cyber Soa', routers: 2 })
  const copy = openDatabase(path)
  expect(await adoptPasswords(copy, here, 'motdepasse12')).toEqual([])
  expect(passwords(copy, here)).toEqual(['secret-du-centre', ''])
  copy.close()
})

test('fichier étranger, abîmé, vide ou plus récent : refusé avec la bonne raison', async () => {
  const dir = tempDir()
  const text = join(dir, 'photo.tapakila')
  writeFileSync(text, 'pas une base')
  expect(() => inspectData(text, LATEST)).toThrow(expect.objectContaining({ code: 'IMPORT_INVALID' }))
  expect(() => inspectData(join(dir, 'absent.db'), LATEST)).toThrow(expect.objectContaining({ code: 'IMPORT_INVALID' }))

  const foreign = join(dir, 'autre.db')
  const other = openDatabase(foreign)
  other.exec('create table chansons(titre text)')
  other.close()
  expect(() => inspectData(foreign, LATEST)).toThrow(expect.objectContaining({ code: 'IMPORT_INVALID' }))

  // Base de Tapakila sans compte : rien à reprendre.
  const blank = join(dir, 'vide.db')
  await migratedDb().backup(blank)
  expect(() => inspectData(blank, LATEST)).toThrow(expect.objectContaining({ code: 'IMPORT_INVALID' }))

  const newer = join(dir, 'futur.db')
  await db.backup(newer)
  const future = openDatabase(newer)
  future.pragma(`user_version = ${LATEST + 1}`)
  future.close()
  expect(() => inspectData(newer, LATEST)).toThrow(expect.objectContaining({ code: 'IMPORT_NEWER' }))
})

test('clé USB retirée : une erreur claire, aucun fichier à moitié écrit', async () => {
  const path = join(tempDir(), 'absent', 'mes-donnees.tapakila')
  await expect(exportData({ db, secrets: here, password: 'motdepasse12', path })).rejects.toMatchObject({ code: 'PRINT_SAVE_FAILED' })
  expect(existsSync(path)).toBe(false)
})

test('exporter deux fois au même endroit remplace le fichier', async () => {
  const path = join(tempDir(), 'mes-donnees.tapakila')
  await exportData({ db, secrets: here, password: 'motdepasse12', path })
  db.prepare("update settings set value = '\"Cyber Soa 2\"' where key = 'businessName'").run()
  await exportData({ db, secrets: here, password: 'motdepasse12', path })
  expect(inspectData(path, LATEST).businessName).toBe('Cyber Soa 2')
})
