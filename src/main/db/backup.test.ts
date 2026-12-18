import { readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from 'vitest'
import { migratedDb, tempDir } from '../testing/db'
import { runDailyBackup } from './backup'

test('une sauvegarde par jour', async () => {
  const db = migratedDb()
  const dir = tempDir()
  const path = await runDailyBackup(db, dir, new Date(2026, 11, 13, 9))
  expect(basename(path!)).toBe('tapakila-2026-12-13.db')
  expect(await runDailyBackup(db, dir, new Date(2026, 11, 13, 18))).toBeNull()
})

test('garde les 7 plus récentes, anciennes sauvegardes MikroDede comprises, et ne touche pas aux autres fichiers', async () => {
  const dir = tempDir()
  for (let day = 1; day <= 9; day++) writeFileSync(join(dir, `mikrodede-2026-12-0${day}.db`), '')
  writeFileSync(join(dir, 'notes.txt'), 'à garder')
  await runDailyBackup(migratedDb(), dir, new Date(2026, 11, 13, 9))
  expect(readdirSync(dir).sort()).toEqual([
    'mikrodede-2026-12-04.db',
    'mikrodede-2026-12-05.db',
    'mikrodede-2026-12-06.db',
    'mikrodede-2026-12-07.db',
    'mikrodede-2026-12-08.db',
    'mikrodede-2026-12-09.db',
    'notes.txt',
    'tapakila-2026-12-13.db'
  ])
})

test('tri par date : une sauvegarde Tapakila ancienne part avant une MikroDede récente', async () => {
  const dir = tempDir()
  writeFileSync(join(dir, 'tapakila-2026-11-01.db'), '')
  for (let day = 1; day <= 7; day++) writeFileSync(join(dir, `mikrodede-2026-12-0${day}.db`), '')
  await runDailyBackup(migratedDb(), dir, new Date(2026, 11, 13, 9))
  const names = readdirSync(dir)
  expect(names).not.toContain('tapakila-2026-11-01.db')
  expect(names).not.toContain('mikrodede-2026-12-01.db')
  expect(names).toContain('tapakila-2026-12-13.db')
  expect(names).toHaveLength(7)
})
