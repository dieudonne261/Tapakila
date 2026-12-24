import { AppError } from '../errors'

/** Refus pour droits insuffisants → `ROUTER_FORBIDDEN` ; toute autre erreur est rendue telle quelle. */
export function routerError(err: unknown): unknown {
  const forbidden =
    err instanceof AppError && err.code === 'ROUTER_TRAP' && /not enough permissions/i.test(err.detail ?? '')
  return forbidden ? new AppError('ROUTER_FORBIDDEN') : err
}
