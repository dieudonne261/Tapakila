import { randomInt } from 'node:crypto'
import { CODE_CHARS, type CodeKind } from '../../shared/ticket-codes'

export function randomCode(kind: CodeKind, length: number): string {
  const chars = CODE_CHARS[kind]
  return Array.from({ length }, () => chars[randomInt(chars.length)]).join('')
}
