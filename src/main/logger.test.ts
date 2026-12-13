import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { createFileLogger } from './logger'
import { tempDir } from './testing/db'

test('écrit une ligne datée avec le niveau', () => {
  const dir = tempDir()
  createFileLogger(dir).error('échec', new Error('boom'))
  expect(readFileSync(join(dir, 'mikrodede.log'), 'utf8')).toMatch(/^\d{4}-\d\d-\d\dT.+Z ERROR échec .*boom/m)
})

test('fait tourner les fichiers au-delà de maxBytes, 3 au plus', () => {
  const dir = tempDir()
  const log = createFileLogger(dir, { maxBytes: 200, files: 3 })
  for (let i = 0; i < 20; i++) log.info('ligne de test numéro ' + i)
  expect(readdirSync(dir).sort()).toEqual(['mikrodede.log', 'mikrodede.log.1', 'mikrodede.log.2'])
})
