import { AppError } from '../errors'
import { deviceModeError } from './device-mode'

/** Refus pour droits insuffisants ou mode de l'appareil → code précis ; toute autre erreur est rendue telle quelle. */
export function routerError(err: unknown): unknown {
  if (!(err instanceof AppError) || err.code !== 'ROUTER_TRAP') return err
  if (/not enough permissions/i.test(err.detail ?? '')) return new AppError('ROUTER_FORBIDDEN')
  return /not allowed by device-mode/i.test(err.detail ?? '') ? deviceModeError() : err
}
