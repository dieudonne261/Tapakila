import type { ErrorCode } from '../result'
import { fr } from './fr'

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>
}[keyof T & string]

export type MessageKey = Leaves<typeof fr>
export type MessageParams = Record<string, string | number>

/** Texte français de `key`, avec `{nom}` remplacé par `params.nom`. Clé inconnue : renvoie la clé. */
export function t(key: MessageKey, params?: MessageParams): string {
  let node: unknown = fr
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) return key
    node = (node as Record<string, unknown>)[part]
  }
  if (typeof node !== 'string') return key
  return node.replace(/\{(\w+)\}/g, (_m, name: string) =>
    params && params[name] !== undefined ? String(params[name]) : ''
  )
}

/** Message d'erreur affichable ; `detail` (message du routeur, par exemple) remplit `{detail}`. */
export function errorMessage(code: ErrorCode, detail?: string, params?: MessageParams): string {
  return t(`errors.${code}`, { ...params, ...(detail !== undefined ? { detail } : {}) })
}
