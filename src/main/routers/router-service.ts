import { EventEmitter } from 'node:events'
import type {
  RouterInput,
  RouterProbe,
  RouterStatus,
  RouterTestInput,
  RouterTicketInfo,
  RouterUpdateInput,
  RouterView
} from '../../shared/api'
import type { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { SecretBox } from '../secrets/secret-box'
import { probe, RouterConnection, type ConnectionOptions, type OpenSession } from './router-connection'
import type { RouterRepository, RouterRow } from './router-repository'

export interface RouterServiceDeps {
  repo: RouterRepository
  secrets: SecretBox
  audit: AuditService
  open: OpenSession
  connectionOptions?: ConnectionOptions
}

function toView(row: RouterRow): RouterView {
  return {
    id: row.id,
    name: row.name,
    host: row.host,
    port: row.port,
    useTls: row.useTls,
    username: row.username,
    hotspotName: row.hotspotName,
    currency: row.currency,
    wifiName: row.wifiName,
    loginAddress: row.loginAddress,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

const describe = (row: { name: string; host: string; port: number }): string => `${row.name} (${row.host}:${row.port})`

/**
 * Routeurs enregistrés : mots de passe chiffrés, une connexion suivie par routeur, journal d'audit.
 * Émet `'status'` à chaque changement d'état d'une connexion.
 */
export class RouterService extends EventEmitter<{ status: [RouterStatus] }> {
  private readonly connections = new Map<number, RouterConnection>()

  constructor(private readonly deps: RouterServiceDeps) {
    super()
  }

  list(): RouterView[] {
    return this.deps.repo.list().map(toView)
  }

  create(input: RouterInput): RouterView {
    const id = this.deps.repo.insert({
      name: input.name,
      host: input.host,
      port: input.port,
      useTls: input.useTls,
      username: input.username,
      passwordEnc: this.deps.secrets.encrypt(input.password),
      hotspotName: input.hotspotName,
      currency: input.currency
    })
    const row = this.row(id)
    this.deps.audit.record('router.create', describe(row))
    this.startConnection(row)
    return toView(row)
  }

  update(input: RouterUpdateInput): RouterView {
    const current = this.row(input.id)
    this.deps.repo.update(input.id, {
      name: input.name,
      host: input.host,
      port: input.port,
      useTls: input.useTls,
      username: input.username,
      passwordEnc: input.password === null ? current.passwordEnc : this.deps.secrets.encrypt(input.password),
      hotspotName: input.hotspotName,
      currency: input.currency
    })
    const row = this.row(input.id)
    this.deps.audit.record('router.update', describe(row))
    // Nouveaux paramètres : nouvelle connexion.
    void this.stopConnection(row.id)
    this.startConnection(row)
    return toView(row)
  }

  /** Textes des tickets imprimés : la connexion au routeur n'est pas touchée. */
  setTicketInfo(input: RouterTicketInfo): RouterView {
    this.row(input.id)
    this.deps.repo.setTicketInfo(input.id, input.wifiName, input.loginAddress)
    return toView(this.row(input.id))
  }

  async remove(id: number): Promise<void> {
    const row = this.row(id)
    await this.stopConnection(id)
    this.deps.repo.delete(id)
    this.deps.audit.record('router.delete', row.name)
  }

  /** Test de connexion avec une session temporaire, fermée ensuite. */
  async test(input: RouterTestInput): Promise<RouterProbe> {
    let password = input.password
    if (password === null) {
      if (input.id === null) throw new AppError('INVALID_INPUT', 'password')
      password = this.password(this.row(input.id))
    }
    const session = await this.deps.open({
      id: input.id ?? 0,
      host: input.host,
      port: input.port,
      useTls: input.useTls,
      username: input.username,
      password
    })
    try {
      return await probe(session)
    } finally {
      session.close()
    }
  }

  statuses(): RouterStatus[] {
    return this.deps.repo
      .list()
      .map((row) => this.connections.get(row.id)?.status())
      .filter((status): status is RouterStatus => status !== undefined)
  }

  reconnect(id: number): void {
    this.connection(id).reconnectNow()
  }

  /** Démarre la connexion de chaque routeur enregistré (sans attendre : un routeur éteint ne bloque rien). */
  startAll(): void {
    for (const row of this.deps.repo.list()) {
      if (!this.connections.has(row.id)) this.startConnection(row)
    }
  }

  /** Mots de passe repris d'un fichier importé : les connexions repartent avec eux. */
  async renew(ids: readonly number[]): Promise<void> {
    for (const id of ids) {
      await this.stopConnection(id)
      this.startConnection(this.row(id))
    }
  }

  async stopAll(): Promise<void> {
    const ids = [...this.connections.keys()]
    await Promise.all(ids.map((id) => this.stopConnection(id)))
  }

  /** Connexion suivie d'un routeur, pour les modules des lots suivants. */
  connection(id: number): RouterConnection {
    const connection = this.connections.get(id)
    if (!connection) throw new AppError('NOT_FOUND')
    return connection
  }

  private row(id: number): RouterRow {
    const row = this.deps.repo.get(id)
    if (!row) throw new AppError('NOT_FOUND')
    return row
  }

  private password(row: RouterRow): string {
    try {
      return this.deps.secrets.decrypt(row.passwordEnc)
    } catch {
      // Chiffré par un autre compte Windows ou base copiée d'un autre PC : à ressaisir.
      throw new AppError('ROUTER_AUTH_FAILED', 'mot de passe enregistré illisible')
    }
  }

  private startConnection(row: RouterRow): void {
    let password: string
    let open = this.deps.open
    try {
      password = this.password(row)
    } catch (err) {
      password = ''
      open = () => Promise.reject(err)
    }
    const connection = new RouterConnection(
      { id: row.id, host: row.host, port: row.port, useTls: row.useTls, username: row.username, password },
      open,
      this.deps.connectionOptions
    )
    connection.on('status', (status) => this.emit('status', status))
    this.connections.set(row.id, connection)
    connection.start()
  }

  private async stopConnection(id: number): Promise<void> {
    const connection = this.connections.get(id)
    if (!connection) return
    this.connections.delete(id)
    connection.removeAllListeners('status')
    await connection.stop()
  }
}
