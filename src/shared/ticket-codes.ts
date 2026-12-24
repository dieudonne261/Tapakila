// Codes des tickets : caractères permis et longueur nécessaire, communs au formulaire et au générateur.
export type CodeKind = 'digits' | 'letters' | 'mixed'
export const CODE_KINDS: readonly CodeKind[] = ['mixed', 'digits', 'letters']

// Sans i, l, o ; le mélange exclut aussi 0 et 1 : rien ne se confond sur un ticket imprimé.
const LETTERS = 'abcdefghjkmnpqrstuvwxyz'
export const CODE_CHARS: Record<CodeKind, string> = {
  digits: '0123456789',
  letters: LETTERS,
  mixed: LETTERS + '23456789'
}

export const MIN_CODE_LENGTH = 4
export const MAX_CODE_LENGTH = 12
/** Codes possibles par ticket : en dessous, un code se devine trop facilement. */
const CODES_PER_TICKET = 1000

export const codeSpace = (kind: CodeKind, length: number): number => CODE_CHARS[kind].length ** length

/** Longueur la plus courte acceptée pour cette quantité. */
export function minLength(kind: CodeKind, quantity: number): number {
  let length = MIN_CODE_LENGTH
  while (codeSpace(kind, length) < quantity * CODES_PER_TICKET) length += 1
  return length
}
