import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { askErase, eraseIfAsked } from './reset'
import { tempDir } from './testing/db'

function folder(): string {
  const dir = tempDir()
  for (const name of ['data', 'backups', 'logs']) {
    mkdirSync(join(dir, name))
    writeFileSync(join(dir, name, 'fichier.db'), 'x')
  }
  // Fichiers de Chromium, dont la clé de chiffrement de Windows : ils restent.
  writeFileSync(join(dir, 'Local State'), '{}')
  return dir
}

test('sans demande, rien n’est effacé', () => {
  const dir = folder()
  expect(eraseIfAsked(dir)).toBe(false)
  expect(existsSync(join(dir, 'data', 'fichier.db'))).toBe(true)
})

test('après une demande : base, sauvegardes et journaux effacés, une seule fois', () => {
  const dir = folder()
  askErase(dir)
  // La demande seule ne touche à rien : la base est encore ouverte.
  expect(existsSync(join(dir, 'data', 'fichier.db'))).toBe(true)
  expect(eraseIfAsked(dir)).toBe(true)
  expect(readdirSync(dir)).toEqual(['Local State'])
  mkdirSync(join(dir, 'data'))
  writeFileSync(join(dir, 'data', 'nouveau.db'), 'x')
  expect(eraseIfAsked(dir)).toBe(false)
  expect(existsSync(join(dir, 'data', 'nouveau.db'))).toBe(true)
})

test('effacement coupé au milieu : il reprend au démarrage suivant', () => {
  const dir = folder()
  askErase(dir)
  let done = 0
  const cut = (path: string): void => {
    if (done++ > 0) throw new Error('coupure')
    rmSync(path, { recursive: true })
  }
  expect(() => eraseIfAsked(dir, cut)).toThrow('coupure')
  expect(readdirSync(dir).length).toBeGreaterThan(1)
  expect(eraseIfAsked(dir)).toBe(true)
  expect(readdirSync(dir)).toEqual(['Local State'])
})
