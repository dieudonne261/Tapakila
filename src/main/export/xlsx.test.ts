import { inflateRawSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { buildXlsx } from './xlsx'

/** Relit l'archive par son répertoire central, comme Excel. */
function unzip(file: Buffer): Map<string, string> {
  const end = file.lastIndexOf('PK\x05\x06', undefined, 'latin1')
  let at = file.readUInt32LE(end + 16)
  const files = new Map<string, string>()
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    const size = file.readUInt32LE(at + 20)
    const nameLength = file.readUInt16LE(at + 28)
    const local = file.readUInt32LE(at + 42)
    const name = file.toString('utf8', at + 46, at + 46 + nameLength)
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
    files.set(name, inflateRawSync(file.subarray(start, start + size)).toString('utf8'))
    at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32)
  }
  return files
}

const sheet = {
  name: 'Ventes & co',
  columns: [{ header: 'Date', width: 20 }, { header: 'Code', width: 12 }, { header: 'Prix', width: 10 }],
  rows: [[{ date: '2026-12-24T12:00:00' }, '=1+1', 1500], [null, 'a<b>&"\u0001', 0.5]]
}

test('dates, nombres et textes, sans formule possible', () => {
  const files = unzip(buildXlsx([sheet, { ...sheet, name: 'B', rows: [] }]))
  expect([...files.keys()]).toContain('xl/worksheets/sheet2.xml')
  expect(files.get('xl/workbook.xml')).toContain('name="Ventes &amp; co"')
  const xml = files.get('xl/worksheets/sheet1.xml')!
  // 24 décembre 2026 à midi, selon Excel.
  expect(xml).toContain('<c r="A2" s="2"><v>46380.5</v></c>')
  expect(xml).toContain('<c r="B2" t="inlineStr"><is><t xml:space="preserve">=1+1</t></is></c>')
  expect(xml).not.toContain('<f>')
  expect(xml).toContain('<c r="C2" s="3"><v>1500</v></c>')
  expect(xml).toContain('>a&lt;b&gt;&amp;&quot;<')
  expect(xml).toContain('<autoFilter ref="A1:C3"/>')
})
