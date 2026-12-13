import type { z } from 'zod'
import type { Result } from '../../shared/result'
import { AppError } from '../errors'
import type { Logger } from '../logger'

interface IpcEventLike {
  senderFrame?: { url: string } | null
}

/** Sous-ensemble de `ipcMain` utilisé par le registre (remplaçable dans les tests). */
export interface IpcMainLike {
  handle(channel: string, listener: (event: IpcEventLike, arg: unknown) => unknown): void
  on(channel: string, listener: (event: IpcEventLike, arg: unknown) => void): void
}

interface ChannelOptions {
  /** Canal utilisable session verrouillée (écran de connexion). */
  public?: boolean
}

type HandlerInput<S> = S extends z.ZodType ? z.output<S> : void

export interface IpcRegistry {
  handle<S extends z.ZodType | null, O>(
    channel: string,
    schema: S,
    handler: (input: HandlerInput<S>) => O | Promise<O>,
    opts?: ChannelOptions
  ): void
  on(channel: string, handler: () => void, opts?: ChannelOptions): void
}

export interface IpcRegistryDeps {
  ipcMain: IpcMainLike
  isUnlocked: () => boolean
  isTrustedSender: (url: string) => boolean
  logger: Logger
}

/** Noms des champs fautifs, joints par `, ` (jamais les valeurs reçues). */
function invalidFields(issues: z.core.$ZodIssue[]): string {
  const fields = new Set<string>()
  for (const issue of issues) {
    const base = issue.path.map(String)
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields.add([...base, key].join('.'))
    } else if (base.length > 0) {
      fields.add(base.join('.'))
    }
  }
  return [...fields].join(', ')
}

/**
 * Registre des canaux IPC. Pour chaque appel, dans l'ordre : expéditeur fiable, session
 * déverrouillée (sauf canal public), entrée conforme au schéma, puis le gestionnaire.
 * Ne prolonge jamais la session : seul `auth:activity` le fait.
 */
export function createIpcRegistry(deps: IpcRegistryDeps): IpcRegistry {
  const { ipcMain, isUnlocked, isTrustedSender, logger } = deps

  function trusted(event: IpcEventLike): boolean {
    const url = event.senderFrame?.url
    return typeof url === 'string' && isTrustedSender(url)
  }

  return {
    handle(channel, schema, handler, opts = {}) {
      ipcMain.handle(channel, async (event, arg): Promise<Result<unknown>> => {
        if (!trusted(event)) {
          logger.warn('IPC refusé : expéditeur non fiable', { channel })
          return { ok: false, code: 'INTERNAL' }
        }
        if (!opts.public && !isUnlocked()) return { ok: false, code: 'LOCKED' }

        let input: unknown = undefined
        if (schema) {
          const parsed = schema.safeParse(arg)
          if (!parsed.success) {
            const detail = invalidFields(parsed.error.issues)
            return detail ? { ok: false, code: 'INVALID_INPUT', detail } : { ok: false, code: 'INVALID_INPUT' }
          }
          input = parsed.data
        }

        try {
          const value = await handler(input as never)
          return { ok: true, value }
        } catch (err) {
          if (err instanceof AppError) {
            return err.detail === undefined
              ? { ok: false, code: err.code }
              : { ok: false, code: err.code, detail: err.detail }
          }
          logger.error('IPC ' + channel, err)
          return { ok: false, code: 'INTERNAL' }
        }
      })
    },

    on(channel, handler, opts = {}) {
      ipcMain.on(channel, (event) => {
        if (!trusted(event)) {
          logger.warn('IPC refusé : expéditeur non fiable', { channel })
          return
        }
        if (!opts.public && !isUnlocked()) return
        try {
          handler()
        } catch (err) {
          logger.error('IPC ' + channel, err)
        }
      })
    }
  }
}
