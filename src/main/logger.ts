import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

export interface Logger {
  info(msg: string, meta?: Record<string, unknown>): void
  warn(msg: string, meta?: Record<string, unknown>): void
  error(msg: string, err?: unknown): void
}

export const nullLogger: Logger = { info() {}, warn() {}, error() {} }

function toText(value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (value instanceof Error) return (value.stack ?? `${value.name}: ${value.message}`).replace(/\r?\n\s*/g, ' | ')
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

/** Journal d'erreurs dans `dir/mikrodede.log`, avec rotation (`.1`, `.2`…) au-delà de `maxBytes`. */
export function createFileLogger(dir: string, opts: { maxBytes?: number; files?: number } = {}): Logger {
  const maxBytes = opts.maxBytes ?? 1_000_000
  const files = opts.files ?? 3
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'mikrodede.log')

  function rotate(): void {
    for (let i = files - 1; i >= 1; i--) {
      const source = i === 1 ? file : `${file}.${i - 1}`
      if (existsSync(source)) renameSync(source, `${file}.${i}`)
    }
  }

  function write(level: string, msg: string, extra: string | undefined): void {
    const line = `${new Date().toISOString()} ${level} ${msg}${extra ? ' ' + extra : ''}\n`
    try {
      if (existsSync(file) && statSync(file).size + Buffer.byteLength(line) > maxBytes) rotate()
      appendFileSync(file, line)
    } catch {
      // Le journal ne doit jamais faire tomber l'application.
    }
  }

  return {
    info: (msg, meta) => write('INFO', msg, toText(meta)),
    warn: (msg, meta) => write('WARN', msg, toText(meta)),
    error: (msg, err) => write('ERROR', msg, toText(err))
  }
}
