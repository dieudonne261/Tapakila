import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { tempDir } from '../testing/db'
import { findAptos, fontFace } from './aptos'

/** Police réduite aux deux tables lues : graisse (OS/2) et noms. */
function font(family: string, style: string, weight: number): Buffer {
  const names = [[16, family], [17, style]] as const
  const texts = names.map(([, text]) => Buffer.from(text, 'utf16le').swap16())
  const name = Buffer.alloc(6 + 12 * names.length)
  name.writeUInt16BE(names.length, 2)
  name.writeUInt16BE(name.length, 4)
  let offset = 0
  names.forEach(([id], i) => {
    const at = 6 + 12 * i
    ;[3, 1, 0x409, id, texts[i]!.length, offset].forEach((v, k) => name.writeUInt16BE(v, at + 2 * k))
    offset += texts[i]!.length
  })
  const os2 = Buffer.alloc(96)
  os2.writeUInt16BE(weight, 4)
  const tables = [['OS/2', os2], ['name', Buffer.concat([name, ...texts])]] as const
  const head = Buffer.alloc(12 + 16 * tables.length)
  head.writeUInt32BE(0x00010000, 0)
  head.writeUInt16BE(tables.length, 4)
  let at = head.length
  tables.forEach(([tag, data], i) => {
    head.write(tag, 12 + 16 * i, 'latin1')
    head.writeUInt32BE(at, 20 + 16 * i)
    head.writeUInt32BE(data.length, 24 + 16 * i)
    at += data.length
  })
  return Buffer.concat([head, ...tables.map(([, data]) => data)])
}

test('graisse et nom lus dans le fichier', () => {
  expect(fontFace(font('Aptos', 'Bold', 700))).toEqual({ family: 'Aptos', style: 'Bold', weight: 700 })
  expect(fontFace(Buffer.from('pas une police'))).toBeNull()
  expect(fontFace(Buffer.alloc(0))).toBeNull()
})

test('Aptos posée par Microsoft 365 : droites seulement, une par graisse, sans les variantes', () => {
  const root = tempDir()
  const put = (folder: string, file: string, data: Buffer): void => {
    mkdirSync(join(root, folder), { recursive: true })
    writeFileSync(join(root, folder, file), data)
  }
  put('Aptos', '1.ttf', font('Aptos', 'Regular', 400))
  put('Aptos', '2.ttf', font('Aptos', 'Italic', 400))
  put('Aptos', '3.ttf', font('Aptos', 'Bold', 700))
  put('Aptos', '4.ttf', Buffer.from('abîmée'))
  put('Aptos SemiBold', '5.ttf', font('Aptos', 'SemiBold', 600))
  put('Aptos Display', '6.ttf', font('Aptos', 'Display', 400))
  put('Aptos Narrow', '7.ttf', font('Aptos Narrow', 'Regular', 400))
  expect(findAptos(root).map((f) => f.weight).sort()).toEqual([400, 600, 700])
})

test('sans Microsoft 365, ou sans la graisse normale : rien, Google Sans prend le relais', () => {
  const root = tempDir()
  expect(findAptos(join(root, 'absent'))).toEqual([])
  mkdirSync(join(root, 'Aptos'))
  writeFileSync(join(root, 'Aptos', '3.ttf'), font('Aptos', 'Bold', 700))
  expect(findAptos(root)).toEqual([])
})
