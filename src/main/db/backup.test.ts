import { readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from 'vitest'
import { migratedDb, tempDir } from '../testing/db'
import { runDailyBackup } from './backup'

test('une sauvegarde par jour', async () => {
  const db = migratedDb()
  const dir = tempDir()
  const path = await runDailyBackup(db, dir, new Date(2026, 11, 13, 9))
  expect(basename(path!)).toBe('mikrodede-2026-12-13.db')
  expect(await runDailyBackup(db, dir, new Date(2026, 11, 13, 18))).toBeNull()
})

test('garde les 7 plus récentes et ne touche pas aux autres fichiers', async () => {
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
    'mikrodede-2026-12-13.db',
    'notes.txt'
  ])
})
