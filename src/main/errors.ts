import type { ErrorCode } from '../shared/result'

/** Erreur métier : son code part tel quel vers l'interface, qui l'affiche en français. */
export class AppError extends Error {
  readonly code: ErrorCode
  readonly detail?: string

  constructor(code: ErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code)
    this.name = 'AppError'
    this.code = code
    if (detail !== undefined) this.detail = detail
  }
}
