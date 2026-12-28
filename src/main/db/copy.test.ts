import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import { migratedDb, tempDir } from '../testing/db'
import { saveCopy } from './copy'
import { openDatabase } from './database'

const { showSaveDialog } = vi.hoisted(() => ({ showSaveDialog: vi.fn() }))
vi.mock('electron', () => ({ dialog: { showSaveDialog } }))

beforeEach(() => showSaveDialog.mockReset())

test('la copie contient les données, et se rouvre comme une sauvegarde', async () => {
  const db = migratedDb()
  db.prepare("insert into settings(key, value) values ('businessName', '\"Cyber Soa\"')").run()
  const filePath = join(tempDir(), 'copie.db')
  showSaveDialog.mockResolvedValue({ canceled: false, filePath })
  expect(await saveCopy(db, null)).toBe(true)
  const copy = openDatabase(filePath)
  expect(copy.prepare("select value from settings where key = 'businessName'").pluck().get()).toBe('"Cyber Soa"')
  copy.close()
})

test('choix annulé : rien n’est écrit, et ce n’est pas une réussite', async () => {
  showSaveDialog.mockResolvedValue({ canceled: true, filePath: '' })
  expect(await saveCopy(migratedDb(), null)).toBe(false)
})

test('clé USB retirée : une erreur claire, jamais « copie enregistrée »', async () => {
  const filePath = join(tempDir(), 'absent', 'copie.db')
  showSaveDialog.mockResolvedValue({ canceled: false, filePath })
  await expect(saveCopy(migratedDb(), null)).rejects.toMatchObject({ code: 'PRINT_SAVE_FAILED' })
  expect(existsSync(filePath)).toBe(false)
})
