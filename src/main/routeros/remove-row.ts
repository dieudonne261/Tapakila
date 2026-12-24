import { AppError } from '../errors'
import type { Params, Row, RunOptions } from './client'

export type Run = (command: string, params?: Params, opts?: RunOptions) => Promise<Row[]>

/** Supprime une ligne ; déjà partie d'elle-même : le but est atteint. */
export async function removeRow(run: Run, table: string, id: string): Promise<void> {
  try {
    await run(`${table}/remove`, { '.id': id })
  } catch (err) {
    const gone = err instanceof AppError && err.code === 'ROUTER_TRAP' && /no such item/i.test(err.detail ?? '')
    if (!gone) throw err
  }
}
