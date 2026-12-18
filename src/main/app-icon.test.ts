import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/** Tailles d'un fichier .ico (en-tête de 6 octets, puis 16 octets par image ; 0 = 256 px). */
function icoSizes(buf: Buffer): number[] {
  expect(buf.readUInt16LE(0)).toBe(0)
  expect(buf.readUInt16LE(2)).toBe(1)
  const sizes: number[] = []
  for (let i = 0; i < buf.readUInt16LE(4); i++) {
    const entry = 6 + i * 16
    const width = buf[entry]! || 256
    const height = buf[entry + 1]! || 256
    expect(height).toBe(width)
    // L'image elle-même est bien dans le fichier.
    expect(buf.readUInt32LE(entry + 12) + buf.readUInt32LE(entry + 8)).toBeLessThanOrEqual(buf.length)
    sizes.push(width)
  }
  return sizes
}

describe('icône de la fenêtre', () => {
  it('couvre la barre des tâches à toutes les échelles de Windows (16 à 256 px)', () => {
    const ico = readFileSync(fileURLToPath(new URL('../../resources/icon.ico', import.meta.url)))
    expect(icoSizes(ico)).toEqual([16, 20, 24, 32, 40, 48, 64, 256])
  })
})
