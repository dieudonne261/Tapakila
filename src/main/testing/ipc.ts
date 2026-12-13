// Aides de test : faux ipcMain et journal qui enregistre ses appels.
import type { Logger } from '../logger'

export const TRUSTED = 'file:///C:/MikroDede/out/renderer/index.html'

type Listener = (event: { senderFrame: { url: string } | null }, arg: unknown) => unknown

export function fakeIpcMain() {
  const handlers = new Map<string, Listener>()
  const listeners = new Map<string, Listener>()
  return {
    ipcMain: {
      handle(channel: string, listener: Listener): void {
        handlers.set(channel, listener)
      },
      on(channel: string, listener: Listener): void {
        listeners.set(channel, listener)
      }
    },
    call(channel: string, arg?: unknown, url: string = TRUSTED): Promise<unknown> {
      const handler = handlers.get(channel)
      if (!handler) throw new Error('Canal inconnu : ' + channel)
      return Promise.resolve(handler({ senderFrame: { url } }, arg))
    },
    send(channel: string, arg?: unknown, url: string = TRUSTED): void {
      listeners.get(channel)?.({ senderFrame: { url } }, arg)
    }
  }
}

export function recordingLogger(): Logger & { calls: unknown[][] } {
  const calls: unknown[][] = []
  return {
    calls,
    info: (...args) => void calls.push(['info', ...args]),
    warn: (...args) => void calls.push(['warn', ...args]),
    error: (...args) => void calls.push(['error', ...args])
  }
}
