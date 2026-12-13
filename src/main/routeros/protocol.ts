// Protocole binaire de l'API RouterOS (ports 8728 / 8729) : mots préfixés par leur longueur,
// phrases terminées par un mot vide. Écrit pour MikroDede d'après la documentation publique de MikroTik.

/** Longueur d'un mot, encodée sur 1 à 5 octets. */
export function encodeLength(n: number): Buffer {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw new RangeError(`Longueur invalide : ${n}`)
  if (n < 0x80) return Buffer.from([n])
  if (n < 0x4000) {
    const v = n | 0x8000
    return Buffer.from([(v >>> 8) & 0xff, v & 0xff])
  }
  if (n < 0x200000) {
    const v = n | 0xc00000
    return Buffer.from([(v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff])
  }
  if (n < 0x10000000) {
    const v = (n | 0xe0000000) >>> 0
    return Buffer.from([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff])
  }
  return Buffer.from([0xf0, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff])
}

/** Phrase complète : chaque mot en UTF-8 précédé de sa longueur en octets, puis le mot vide final. */
export function encodeSentence(words: string[]): Buffer {
  const parts: Buffer[] = []
  for (const word of words) {
    const bytes = Buffer.from(word, 'utf8')
    parts.push(encodeLength(bytes.length), bytes)
  }
  parts.push(Buffer.from([0]))
  return Buffer.concat(parts)
}

/** Lit une longueur au début de `buf` ; `null` si les octets ne sont pas encore tous arrivés. */
function readLength(buf: Buffer, offset: number): { length: number; size: number } | null {
  if (offset >= buf.length) return null
  const first = buf[offset]!
  let size: number
  if (first < 0x80) size = 1
  else if (first < 0xc0) size = 2
  else if (first < 0xe0) size = 3
  else if (first < 0xf0) size = 4
  else if (first === 0xf0) size = 5
  else throw new Error(`Réponse du routeur illisible : octet de contrôle 0x${first.toString(16)}`)
  if (offset + size > buf.length) return null
  switch (size) {
    case 1:
      return { length: first, size }
    case 2:
      return { length: ((first & 0x3f) << 8) | buf[offset + 1]!, size }
    case 3:
      return { length: ((first & 0x1f) << 16) | (buf[offset + 1]! << 8) | buf[offset + 2]!, size }
    case 4:
      return {
        length: (((first & 0x0f) << 24) | (buf[offset + 1]! << 16) | (buf[offset + 2]! << 8) | buf[offset + 3]!) >>> 0,
        size
      }
    default:
      return { length: buf.readUInt32BE(offset + 1), size }
  }
}

/** Reconstitue les phrases à partir des paquets TCP, quel que soit leur découpage. */
export class SentenceDecoder {
  private pending: Buffer = Buffer.alloc(0)
  private words: string[] = []

  push(chunk: Buffer): string[][] {
    this.pending = this.pending.length === 0 ? chunk : Buffer.concat([this.pending, chunk])
    const sentences: string[][] = []
    let offset = 0
    for (;;) {
      const header = readLength(this.pending, offset)
      if (!header) break
      const end = offset + header.size + header.length
      if (end > this.pending.length) break
      if (header.length === 0) {
        sentences.push(this.words)
        this.words = []
      } else {
        this.words.push(this.pending.toString('utf8', offset + header.size, end))
      }
      offset = end
    }
    this.pending = offset === 0 ? this.pending : Buffer.from(this.pending.subarray(offset))
    return sentences
  }
}

export type ReplyType = '!re' | '!done' | '!trap' | '!fatal' | '!empty'

export interface Reply {
  type: ReplyType
  tag?: string
  attrs: Record<string, string>
}

const REPLY_TYPES: readonly string[] = ['!re', '!done', '!trap', '!fatal', '!empty']

/** Interprète une phrase de réponse : `=clé=valeur` (coupé au deuxième `=`), `.tag=X`. */
export function parseReply(words: string[]): Reply {
  const [type, ...rest] = words
  if (type === undefined || !REPLY_TYPES.includes(type)) {
    throw new Error(`Réponse du routeur inconnue : ${type ?? '(vide)'}`)
  }
  const reply: Reply = { type: type as ReplyType, attrs: {} }
  for (const word of rest) {
    if (word.startsWith('=')) {
      const sep = word.indexOf('=', 1)
      if (sep === -1) reply.attrs[word.slice(1)] = ''
      else reply.attrs[word.slice(1, sep)] = word.slice(sep + 1)
    } else if (word.startsWith('.tag=')) {
      reply.tag = word.slice('.tag='.length)
    } else if (type === '!fatal' && reply.attrs['message'] === undefined) {
      reply.attrs['message'] = word
    }
  }
  return reply
}
