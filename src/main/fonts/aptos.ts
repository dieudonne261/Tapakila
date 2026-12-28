// Aptos, quand Microsoft 365 l'a posée sur ce PC. C'est une police de Microsoft : elle ne peut pas être livrée avec
// Tapakila, mais rien n'empêche d'afficher celle que le PC possède déjà. Installée dans Windows, elle est trouvée sans
// passer par ici.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { LocalFont } from '../../shared/api'

interface Face {
  family: string
  style: string
  weight: number
}

const STYLES = new Set(['regular', 'semibold', 'bold'])

/** Nom et graisse écrits dans un fichier de police ; `null` : illisible. */
export function fontFace(file: Buffer): Face | null {
  try {
    const tables = new Map<string, number>()
    for (let i = 0; i < file.readUInt16BE(4); i++) {
      const at = 12 + 16 * i
      tables.set(file.toString('latin1', at, at + 4), file.readUInt32BE(at + 8))
    }
    const [names, os2] = [tables.get('name'), tables.get('OS/2')]
    if (names === undefined || os2 === undefined) return null
    const texts = new Map<number, string>()
    const strings = names + file.readUInt16BE(names + 4)
    for (let i = 0; i < file.readUInt16BE(names + 2); i++) {
      const at = names + 6 + 12 * i
      if (file.readUInt16BE(at) !== 3) continue
      const from = strings + file.readUInt16BE(at + 10)
      texts.set(file.readUInt16BE(at + 6), Buffer.from(file.subarray(from, from + file.readUInt16BE(at + 8))).swap16().toString('utf16le'))
    }
    // 16 et 17 : famille et style complets ; 1 et 2 : à défaut.
    const [family, style] = [texts.get(16) ?? texts.get(1), texts.get(17) ?? texts.get(2)]
    return family === undefined || style === undefined ? null : { family, style, weight: file.readUInt16BE(os2 + 4) }
  } catch {
    return null
  }
}

/** Graisses droites d'Aptos dans le dossier des polices de Microsoft 365. Vide sans la graisse normale. */
export function findAptos(root: string): LocalFont[] {
  const found = new Map<number, LocalFont>()
  for (const folder of ['Aptos', 'Aptos SemiBold']) {
    let files: string[]
    try {
      files = readdirSync(join(root, folder))
    } catch {
      continue
    }
    for (const name of files) {
      try {
        const data = readFileSync(join(root, folder, name))
        const face = fontFace(data)
        if (face?.family === 'Aptos' && STYLES.has(face.style.toLowerCase())) found.set(face.weight, { weight: face.weight, data })
      } catch {
        // Fichier tenu par Office : les autres suffisent.
      }
    }
  }
  return found.has(400) ? [...found.values()] : []
}

export const officeFonts = (): string =>
  join(process.env['LOCALAPPDATA'] ?? '', 'Microsoft', 'FontCache', '4', 'CloudFonts')
