// Session RouterOS simulée pour tester RouterConnection et RouterService sans réseau.
import { EventEmitter } from 'node:events'
import { AppError } from '../../errors'
import type { Params, Row, RouterOsSession, RunOptions } from '../../routeros/client'

export type FakeRun = (command: string, params?: Params) => Promise<Row[]>

/** Réponses d'un routeur en bonne santé. */
export const okRun: FakeRun = async (command) => {
  if (command === '/system/identity/print') return [{ name: 'R1' }]
  if (command === '/system/resource/print') return [{ version: '6.49.18', 'board-name': 'hAP' }]
  return []
}

export class FakeSession extends EventEmitter implements RouterOsSession {
  closed = false

  constructor(private readonly runFn: FakeRun) {
    super()
  }

  run(command: string, params?: Params, _opts?: RunOptions): Promise<Row[]> {
    if (this.closed) return Promise.reject(new AppError('ROUTER_OFFLINE'))
    return this.runFn(command, params)
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    this.emit('close')
  }

  /** Coupure côté routeur. */
  drop(): void {
    if (this.closed) return
    this.closed = true
    this.emit('close', new AppError('ROUTER_OFFLINE'))
  }
}
