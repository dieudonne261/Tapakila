// Classeur Excel minimal (Office Open XML) : quelques feuilles de textes, nombres et dates, sans dépendance.
import { crc32, deflateRawSync } from 'node:zlib'

/** `date` : heure sans fuseau, `AAAA-MM-JJTHH:MM:SS`. */
export type Cell = string | number | { date: string } | null

export interface Sheet {
  /** 31 caractères au plus, sans : \ / ? * [ ]. */
  name: string
  columns: { header: string; width: number }[]
  rows: Cell[][]
}

const STYLE = { header: 1, date: 2, integer: 3, decimal: 4 }
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const esc = (text: string): string =>
  // Les caractères de contrôle rendent le fichier illisible pour Excel.
  text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ESCAPES[c]!)

function column(index: number): string {
  const rest = Math.floor(index / 26)
  return (rest > 0 ? column(rest - 1) : '') + String.fromCharCode(65 + (index % 26))
}

/** Numéro de jour d'Excel (1 = 1er janvier 1900, avec son 29 février 1900 imaginaire). */
const serial = (iso: string): number => Date.parse(`${iso}Z`) / 86_400_000 + 25569

function cell(ref: string, value: Cell, style?: number): string {
  if (value === null) return ''
  // Texte en ligne : jamais interprété comme une formule, même s'il commence par « = ».
  if (typeof value === 'string') {
    return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${esc(value)}</t></is></c>`
  }
  if (typeof value === 'number') {
    return `<c r="${ref}" s="${Number.isInteger(value) ? STYLE.integer : STYLE.decimal}"><v>${value}</v></c>`
  }
  return `<c r="${ref}" s="${STYLE.date}"><v>${serial(value.date)}</v></c>`
}

function sheetXml(sheet: Sheet): string {
  const row = (cells: Cell[], n: number, style?: number): string =>
    `<row r="${n}">${cells.map((value, i) => cell(`${column(i)}${n}`, value, style)).join('')}</row>`
  const last = `${column(sheet.columns.length - 1)}${sheet.rows.length + 1}`
  return (
    `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0">` +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    sheet.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`).join('') +
    '</cols><sheetData>' +
    row(sheet.columns.map((c) => c.header), 1, STYLE.header) +
    sheet.rows.map((cells, i) => row(cells, i + 2)).join('') +
    `</sheetData><autoFilter ref="A1:${last}"/></worksheet>`
  )
}

const STYLES =
  `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy\\ hh:mm:ss"/></numFmts>` +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  [164, 3, 4]
    .map((id) => `<xf numFmtId="${id}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`)
    .join('') +
  '</cellXfs></styleSheet>'

/** Archive ZIP : entrées compressées, puis répertoire central. */
function zip(files: [name: string, content: string][]): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, content] of files) {
    const data = Buffer.from(content, 'utf8')
    const packed = deflateRawSync(data)
    const path = Buffer.from(name, 'utf8')
    // Champs communs : version, drapeaux, méthode (deflate), heure, date (1er janvier 1980), CRC, tailles, nom.
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(8, 4)
    common.writeUInt16LE(33, 8)
    common.writeUInt32LE(crc32(data), 10)
    common.writeUInt32LE(packed.length, 14)
    common.writeUInt32LE(data.length, 18)
    common.writeUInt16LE(path.length, 22)
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, path, packed])
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    central.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, tail, path]))
    locals.push(local)
    offset += local.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 0, 'latin1')
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

export function buildXlsx(sheets: readonly Sheet[]): Buffer {
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  const id = (i: number): string => `rId${i + 1}`
  return zip([
    [
      '[Content_Types].xml',
      `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>` +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`).join('') +
        '</Types>'
    ],
    [
      '_rels/.rels',
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`
    ],
    [
      'xl/workbook.xml',
      `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets>` +
        sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="${id(i)}"/>`).join('') +
        '</sheets></workbook>'
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">` +
        sheets.map((_, i) => `<Relationship Id="${id(i)}" Type="${RELS}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="${id(sheets.length)}" Type="${RELS}/styles" Target="styles.xml"/></Relationships>`
    ],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)])
  ])
}
