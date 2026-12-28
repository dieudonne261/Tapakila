import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { tempDir } from '../testing/db'
import { askErase, askImport, eraseIfAsked, importIfAsked, waitingFile } from './requests'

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

test('importation : la base choisie remplace l’actuelle, une seule fois', () => {
  const dir = folder()
  writeFileSync(waitingFile(dir), 'autre')
  // Choisie sans être confirmée : rien ne change, et elle ne reste pas sur le disque.
  expect(importIfAsked(dir)).toBe(false)
  expect(existsSync(waitingFile(dir))).toBe(false)
  expect(readdirSync(join(dir, 'data'))).toEqual(['fichier.db'])

  writeFileSync(waitingFile(dir), 'autre')
  askImport(dir)
  expect(importIfAsked(dir)).toBe(true)
  expect(readdirSync(join(dir, 'data'))).toEqual(['tapakila.db'])
  expect(readFileSync(join(dir, 'data', 'tapakila.db'), 'utf8')).toBe('autre')
  // Les sauvegardes restent.
  expect(existsSync(join(dir, 'backups', 'fichier.db'))).toBe(true)
  expect(importIfAsked(dir)).toBe(false)
})

test('importation coupée après l’effacement de l’ancienne base : elle reprend', () => {
  const dir = folder()
  writeFileSync(waitingFile(dir), 'autre')
  askImport(dir)
  rmSync(join(dir, 'data'), { recursive: true })
  expect(importIfAsked(dir)).toBe(true)
  expect(readFileSync(join(dir, 'data', 'tapakila.db'), 'utf8')).toBe('autre')
})

test('réinitialiser efface aussi une base en attente d’importation', () => {
  const dir = folder()
  writeFileSync(waitingFile(dir), 'autre')
  askErase(dir)
  expect(eraseIfAsked(dir)).toBe(true)
  expect(readdirSync(dir)).toEqual(['Local State'])
})
