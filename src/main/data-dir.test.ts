import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { tempDir } from './testing/db'
import { prepareDatabaseFile, resolveDataDir } from './data-dir'

test('installation neuve : dossier Tapakila', () => {
  const appData = tempDir()
  expect(resolveDataDir(appData)).toBe(join(appData, 'Tapakila'))
})

test('ancien dossier MikroDede seul : renommé en Tapakila, contenu compris', () => {
  const appData = tempDir()
  mkdirSync(join(appData, 'MikroDede', 'data'), { recursive: true })
  writeFileSync(join(appData, 'MikroDede', 'Local State'), 'clé')
  expect(resolveDataDir(appData)).toBe(join(appData, 'Tapakila'))
  expect(existsSync(join(appData, 'MikroDede'))).toBe(false)
  expect(readFileSync(join(appData, 'Tapakila', 'Local State'), 'utf8')).toBe('clé')
})

test('dossier Tapakila déjà créé sans données : on garde l’ancien dossier, sans rien perdre', () => {
  const appData = tempDir()
  mkdirSync(join(appData, 'MikroDede', 'data'), { recursive: true })
  mkdirSync(join(appData, 'Tapakila'))
  expect(resolveDataDir(appData)).toBe(join(appData, 'MikroDede'))
  expect(existsSync(join(appData, 'MikroDede', 'data'))).toBe(true)
})

test('données déjà dans Tapakila : on ne touche à rien', () => {
  const appData = tempDir()
  mkdirSync(join(appData, 'MikroDede', 'data'), { recursive: true })
  mkdirSync(join(appData, 'Tapakila', 'data'), { recursive: true })
  expect(resolveDataDir(appData)).toBe(join(appData, 'Tapakila'))
  expect(existsSync(join(appData, 'MikroDede', 'data'))).toBe(true)
})

test('base mikrodede.db renommée en tapakila.db, avec ses fichiers -wal et -shm', () => {
  const dir = tempDir()
  for (const suffix of ['', '-wal', '-shm']) writeFileSync(join(dir, `mikrodede.db${suffix}`), suffix || 'base')
  expect(prepareDatabaseFile(dir)).toBe(join(dir, 'tapakila.db'))
  expect(readFileSync(join(dir, 'tapakila.db'), 'utf8')).toBe('base')
  expect(existsSync(join(dir, 'tapakila.db-wal'))).toBe(true)
  expect(existsSync(join(dir, 'mikrodede.db'))).toBe(false)
})

test('tapakila.db déjà présente : l’ancienne base n’est pas touchée', () => {
  const dir = tempDir()
  writeFileSync(join(dir, 'tapakila.db'), 'neuve')
  writeFileSync(join(dir, 'mikrodede.db'), 'ancienne')
  expect(prepareDatabaseFile(dir)).toBe(join(dir, 'tapakila.db'))
  expect(readFileSync(join(dir, 'tapakila.db'), 'utf8')).toBe('neuve')
  expect(existsSync(join(dir, 'mikrodede.db'))).toBe(true)
})
