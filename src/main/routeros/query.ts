/** Requête RouterOS « l'une ou l'autre » de ces conditions. */
export function anyOf(words: readonly string[]): string[] {
  return words.flatMap((word, i) => (i === 0 ? [word] : [word, '?#|']))
}
