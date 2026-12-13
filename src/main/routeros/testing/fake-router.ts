// Faux routeur RouterOS v6 pour les tests et la démonstration (`npm run fake-router`).
import { createHash, randomBytes } from 'node:crypto'
import { createServer, type Socket } from 'node:net'
import { encodeSentence, SentenceDecoder } from '../protocol'

export type FakeHandler = (words: string[]) => string[][] | 'silent'

export interface FakeRouterOptions {
  /** 0 = port libre choisi par le système. */
  port?: number
  username?: string
  password?: string
  /** Ouverture de session par défi MD5 (RouterOS antérieur à 6.43). */
  legacyLogin?: boolean
  identity?: string
  version?: string
  board?: string
  /** Remplace ou ajoute des commandes. */
  handlers?: Record<string, FakeHandler>
}

export interface FakeRouter {
  port: number
  /** Toutes les phrases reçues, dans l'ordre. */
  received: string[][]
  /** Nombre de connexions ouvertes. */
  connections(): number
  /** Coupe brutalement toutes les connexions (routeur débranché). */
  dropAll(): void
  close(): Promise<void>
}

function attr(words: string[], name: string): string | undefined {
  const prefix = `=${name}=`
  return words.find((w) => w.startsWith(prefix))?.slice(prefix.length)
}

export function startFakeRouter(opts: FakeRouterOptions = {}): Promise<FakeRouter> {
  const username = opts.username ?? 'admin'
  const password = opts.password ?? ''
  const identity = opts.identity ?? 'MikroTik'
  const version = opts.version ?? '6.49.18 (long-term)'
  const board = opts.board ?? 'hAP ac2'
  const received: string[][] = []
  const sockets = new Set<Socket>()

  function builtin(command: string, words: string[], challenge: { value: string | null }): string[][] | 'silent' {
    switch (command) {
      case '/login': {
        const authFailed = [['!trap', '=message=invalid user name or password (6)'], ['!done']]
        if (opts.legacyLogin) {
          const response = attr(words, 'response')
          if (response === undefined || challenge.value === null) {
            challenge.value = randomBytes(16).toString('hex')
            return [['!done', `=ret=${challenge.value}`]]
          }
          const expected =
            '00' +
            createHash('md5')
              .update(Buffer.concat([Buffer.from([0]), Buffer.from(password, 'utf8'), Buffer.from(challenge.value, 'hex')]))
              .digest('hex')
          challenge.value = null
          return attr(words, 'name') === username && response === expected ? [['!done']] : authFailed
        }
        return attr(words, 'name') === username && attr(words, 'password') === password ? [['!done']] : authFailed
      }
      case '/system/identity/print':
        return [['!re', `=name=${identity}`], ['!done']]
      case '/system/resource/print':
        return [['!re', `=version=${version}`, `=board-name=${board}`], ['!done']]
      case '/silent':
        return 'silent'
      case '/nothing':
        return [['!empty'], ['!done']]
      case '/cancel':
        return [['!done']]
      default:
        return [['!trap', '=message=no such command'], ['!done']]
    }
  }

  const server = createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('error', () => socket.destroy())
    const decoder = new SentenceDecoder()
    const challenge = { value: null as string | null }
    socket.on('data', (chunk) => {
      let sentences: string[][]
      try {
        sentences = decoder.push(chunk)
      } catch {
        socket.destroy()
        return
      }
      for (const words of sentences) {
        received.push(words)
        const [command = ''] = words
        const tagWord = words.find((w) => w.startsWith('.tag='))
        const custom = opts.handlers?.[command]
        const replies = custom ? custom(words) : builtin(command, words, challenge)
        if (replies === 'silent') continue
        for (const reply of replies) {
          socket.write(encodeSentence(tagWord && reply[0] !== '!fatal' ? [...reply, tagWord] : reply))
          if (reply[0] === '!fatal') socket.end()
        }
      }
    })
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(opts.port ?? 0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port
      resolve({
        port,
        received,
        connections: () => sockets.size,
        dropAll() {
          for (const socket of sockets) socket.destroy()
        },
        close() {
          for (const socket of sockets) socket.destroy()
          return new Promise((done) => server.close(() => done()))
        }
      })
    })
  })
}
