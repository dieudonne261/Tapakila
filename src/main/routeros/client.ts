// Client de l'API RouterOS v6 (écart assumé 2 : écrit pour le projet au lieu de node-routeros).
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { connect as netConnect, type Socket } from 'node:net'
import { connect as tlsConnect } from 'node:tls'
import type { ErrorCode } from '../../shared/result'
import { AppError } from '../errors'
import { encodeSentence, parseReply, SentenceDecoder, type Reply } from './protocol'

export type Row = Record<string, string>
export type Params = Record<string, string | number | boolean>

export interface RunOptions {
  /** Délai de réponse (5 s par défaut). */
  timeoutMs?: number
  /** Mots de requête ajoutés tels quels, par exemple `?name=x`. */
  query?: string[]
}

export interface ConnectOptions {
  host: string
  port: number
  tls: boolean
  /** Délai de connexion et délai par défaut des commandes (5 s). */
  timeoutMs?: number
}

export interface RouterOsSession {
  run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]>
  close(): void
  readonly closed: boolean
  on(event: 'close', cb: (err?: AppError) => void): this
}

const DEFAULT_TIMEOUT_MS = 5000
const UNREACHABLE_CODES = new Set(['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND', 'ECONNRESET', 'EAI_AGAIN'])

interface Pending {
  command: string
  rows: Row[]
  resolve: (result: { rows: Row[]; done: Row }) => void
  reject: (err: AppError) => void
  timer: ReturnType<typeof setTimeout>
}

function errorCode(err: unknown): string | undefined {
  return typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : undefined
}

function encodeParam(value: string | number | boolean): string {
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  return String(value)
}

export class RouterOsClient extends EventEmitter implements RouterOsSession {
  private readonly decoder = new SentenceDecoder()
  private readonly pending = new Map<string, Pending>()
  private nextTag = 1
  private isClosed = false
  private lastError: unknown = null

  private constructor(
    private readonly socket: Socket,
    private readonly defaultTimeoutMs: number
  ) {
    super()
    socket.setNoDelay(true)
    socket.setKeepAlive(true, 10_000)
    socket.on('data', (chunk: Buffer) => this.onData(chunk))
    socket.on('error', (err) => {
      this.lastError = err
    })
    socket.on('close', () => {
      const code = errorCode(this.lastError)
      this.shutdown(new AppError('ROUTER_OFFLINE', code))
    })
  }

  /** Ouvre la connexion TCP (ou TLS pour le port 8729). */
  static connect(opts: ConnectOptions): Promise<RouterOsClient> {
    const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS
    return new Promise((resolve, reject) => {
      let tcpConnected = false
      let settled = false
      const socket: Socket = opts.tls
        ? // Routeurs du réseau local avec certificats auto-signés : pas de vérification de l'émetteur.
          tlsConnect({ host: opts.host, port: opts.port, rejectUnauthorized: false, minVersion: 'TLSv1.2' })
        : netConnect({ host: opts.host, port: opts.port })

      const fail = (code: ErrorCode, detail?: string): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        socket.destroy()
        reject(new AppError(code, detail))
      }
      // En TLS, tout échec après la connexion TCP vient de la poignée de main (api-ssl sans certificat, mauvais port).
      const inHandshake = (): boolean => opts.tls && tcpConnected

      const timer = setTimeout(() => {
        fail(inHandshake() ? 'ROUTER_TLS_FAILED' : 'ROUTER_TIMEOUT')
      }, timeoutMs)

      socket.once('connect', () => {
        tcpConnected = true
      })
      socket.once(opts.tls ? 'secureConnect' : 'connect', () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        socket.removeListener('error', onError)
        socket.removeListener('close', onClose)
        resolve(new RouterOsClient(socket, timeoutMs))
      })
      const onError = (err: unknown): void => {
        const code = errorCode(err)
        if (inHandshake()) fail('ROUTER_TLS_FAILED', code)
        else if (code === 'ETIMEDOUT') fail('ROUTER_TIMEOUT', code)
        else if (code && UNREACHABLE_CODES.has(code)) fail('ROUTER_UNREACHABLE', code)
        else if (opts.tls && (code?.startsWith('ERR_SSL') || code?.startsWith('ERR_TLS'))) fail('ROUTER_TLS_FAILED', code)
        else fail('ROUTER_UNREACHABLE', code)
      }
      const onClose = (): void => fail(inHandshake() ? 'ROUTER_TLS_FAILED' : 'ROUTER_UNREACHABLE')
      socket.on('error', onError)
      socket.on('close', onClose)
    })
  }

  get closed(): boolean {
    return this.isClosed
  }

  run(command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> {
    return this.exchange(command, params, opts).then((result) => result.rows)
  }

  /** Ouvre la session : RouterOS ≥ 6.43 en clair dans le canal, sinon défi MD5. */
  async login(username: string, password: string): Promise<void> {
    try {
      const first = await this.exchange('/login', { name: username, password })
      const challenge = first.done['ret']
      if (challenge === undefined) return
      const digest = createHash('md5')
        .update(Buffer.concat([Buffer.from([0]), Buffer.from(password, 'utf8'), Buffer.from(challenge, 'hex')]))
        .digest('hex')
      await this.exchange('/login', { name: username, response: '00' + digest })
    } catch (err) {
      if (err instanceof AppError && err.code === 'ROUTER_TRAP') throw new AppError('ROUTER_AUTH_FAILED')
      throw err
    }
  }

  close(): void {
    if (this.isClosed) return
    this.shutdown(undefined)
    this.socket.destroy()
  }

  private exchange(command: string, params: Params = {}, opts: RunOptions = {}): Promise<{ rows: Row[]; done: Row }> {
    if (this.isClosed) return Promise.reject(new AppError('ROUTER_OFFLINE'))
    const tag = String(this.nextTag++)
    const words = [command]
    for (const [key, value] of Object.entries(params)) words.push(`=${key}=${encodeParam(value)}`)
    if (opts.query) words.push(...opts.query)
    words.push(`.tag=${tag}`)

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.delete(tag)) return
        reject(new AppError('ROUTER_TIMEOUT', command))
        // Arrêter la commande côté routeur ; la réponse tardive sera ignorée (étiquette inconnue).
        if (!this.isClosed) this.socket.write(encodeSentence(['/cancel', `=tag=${tag}`, `.tag=${this.nextTag++}`]))
      }, opts.timeoutMs ?? this.defaultTimeoutMs)
      this.pending.set(tag, { command, rows: [], resolve, reject, timer })
      this.socket.write(encodeSentence(words))
    })
  }

  private onData(chunk: Buffer): void {
    let sentences: string[][]
    try {
      sentences = this.decoder.push(chunk)
    } catch (err) {
      this.lastError = err
      this.socket.destroy()
      return
    }
    for (const words of sentences) {
      let reply: Reply
      try {
        reply = parseReply(words)
      } catch (err) {
        this.lastError = err
        this.socket.destroy()
        return
      }
      this.dispatch(reply)
    }
  }

  private dispatch(reply: Reply): void {
    if (reply.type === '!fatal') {
      this.shutdown(new AppError('ROUTER_OFFLINE', reply.attrs['message']))
      this.socket.destroy()
      return
    }
    // Étiquette inconnue : réponse à une commande déjà terminée (délai dépassé, !trap, !empty) : ignorée.
    const entry = reply.tag === undefined ? undefined : this.pending.get(reply.tag)
    if (!entry || reply.tag === undefined) return
    switch (reply.type) {
      case '!re':
        entry.rows.push(reply.attrs)
        return
      case '!trap':
        this.settle(reply.tag, entry)
        entry.reject(new AppError('ROUTER_TRAP', reply.attrs['message'] ?? ''))
        return
      case '!empty':
        this.settle(reply.tag, entry)
        entry.resolve({ rows: [], done: {} })
        return
      case '!done':
        this.settle(reply.tag, entry)
        entry.resolve({ rows: entry.rows, done: reply.attrs })
        return
    }
  }

  private settle(tag: string, entry: Pending): void {
    clearTimeout(entry.timer)
    this.pending.delete(tag)
  }

  /** Rejette tout ce qui est en cours et émet `close` une seule fois. */
  private shutdown(err: AppError | undefined): void {
    if (this.isClosed) return
    this.isClosed = true
    for (const [tag, entry] of this.pending) {
      this.settle(tag, entry)
      entry.reject(err ?? new AppError('ROUTER_OFFLINE'))
    }
    this.emit('close', err)
  }
}

/** Connexion puis ouverture de session ; la connexion est fermée si l'ouverture échoue. */
export async function openSession(
  opts: ConnectOptions & { username: string; password: string }
): Promise<RouterOsSession> {
  const client = await RouterOsClient.connect(opts)
  try {
    await client.login(opts.username, opts.password)
    return client
  } catch (err) {
    client.close()
    // Coupure avant la fin de la connexion : ce n'est pas le service API (port de Winbox, SSH)
    // ou l'adresse du PC est refusée dans /ip service. Le message de ROUTER_UNREACHABLE parle du port et du service.
    if (err instanceof AppError && err.code === 'ROUTER_OFFLINE') throw new AppError('ROUTER_UNREACHABLE', err.detail)
    throw err
  }
}
