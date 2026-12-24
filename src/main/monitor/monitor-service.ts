import type { InterfaceCounters, TrafficSample } from '../../shared/api'
import { AppError } from '../errors'
import type { Params, Row } from '../routeros/client'
import { routerError } from '../routeros/errors'

/** Le côté d'une interface change rarement : inutile de le redemander toutes les 2 s. */
const SIDES_TTL_MS = 60_000

export interface MonitorServiceDeps {
  routers: {
    connection(id: number): { run(command: string, params?: Params): Promise<Row[]>; refreshHealth(): Promise<void> }
  }
  /** Horloge qui ne recule jamais (ms). */
  now?: () => number
}

/** Lecture des connectés (tableau de bord) et des compteurs d'interfaces (trafic). */
export class MonitorService {
  /** Interfaces tournées vers les clients, par routeur. */
  private readonly sides = new Map<number, { names: Set<string>; readAt: number }>()

  constructor(private readonly deps: MonitorServiceDeps) {}

  /** Nombre de clients en ligne ; l'état du routeur (processeur, mémoire) part avec son événement habituel. */
  async clients(routerId: number): Promise<number> {
    const connection = this.deps.routers.connection(routerId)
    try {
      const rows = await connection.run('/ip/hotspot/active/print', { '.proplist': '.id' })
      await connection.refreshHealth()
      return rows.length
    } catch (err) {
      throw routerError(err)
    }
  }

  async traffic(routerId: number): Promise<TrafficSample> {
    const clientSide = await this.clientSide(routerId)
    const rows = await this.run(routerId, '/interface/print', {
      '.proplist': 'name,running,disabled,dynamic,rx-byte,tx-byte'
    })
    const interfaces = rows
      // Interfaces dynamiques : une par abonné PPPoE, elles noieraient la liste.
      .filter((row) => row['disabled'] !== 'true' && row['dynamic'] !== 'true')
      .map((row): InterfaceCounters => {
        const name = row['name'] ?? ''
        return {
          name,
          running: row['running'] === 'true',
          clientSide: clientSide.has(name),
          rx: Number(row['rx-byte'] ?? 0),
          tx: Number(row['tx-byte'] ?? 0)
        }
      })
    return { at: this.now(), interfaces }
  }

  /** Interfaces du hotspot et ports de leurs ponts : le routeur y émet ce que les clients téléchargent. */
  private async clientSide(routerId: number): Promise<Set<string>> {
    const known = this.sides.get(routerId)
    if (known && this.now() - known.readAt < SIDES_TTL_MS) return known.names
    const hotspots = await this.optional(routerId, '/ip/hotspot/print', { '.proplist': 'interface,disabled' })
    const names = new Set(hotspots.filter((h) => h['disabled'] !== 'true').map((h) => h['interface'] ?? ''))
    const ports = await this.optional(routerId, '/interface/bridge/port/print', { '.proplist': 'interface,bridge' })
    const bridged = ports.filter((p) => names.has(p['bridge'] ?? '')).map((p) => p['interface'] ?? '')
    for (const name of bridged) names.add(name)
    this.sides.set(routerId, { names, readAt: this.now() })
    return names
  }

  /** Routeur sans hotspot ou sans pont : la commande peut être refusée, le débit reste lisible. */
  private async optional(routerId: number, command: string, params: Params): Promise<Row[]> {
    try {
      return await this.run(routerId, command, params)
    } catch (err) {
      if (err instanceof AppError && err.code === 'ROUTER_TRAP') return []
      throw err
    }
  }

  private async run(routerId: number, command: string, params: Params): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(routerId).run(command, params)
    } catch (err) {
      throw routerError(err)
    }
  }

  private now(): number {
    return this.deps.now?.() ?? performance.now()
  }
}
