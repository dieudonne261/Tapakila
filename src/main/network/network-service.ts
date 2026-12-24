import type {
  AccessAction,
  AccessAddInput,
  AccessEntry,
  AccessType,
  HotspotCookie,
  LeaseView,
  NetworkDevice
} from '../../shared/api'
import { durationSeconds } from '../../shared/duration'
import { addressIn, byAddress } from '../../shared/network'
import type { AuditAction, AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { Params, Row, RunOptions } from '../routeros/client'
import { routerError } from '../routeros/errors'
import { removeRow, type Run } from '../routeros/remove-row'

const BINDINGS = '/ip/hotspot/ip-binding'
const LEASES = '/ip/dhcp-server/lease'
const COOKIES = '/ip/hotspot/cookie'
const HOSTS = '/ip/hotspot/host'
const ACTIVE = '/ip/hotspot/active'
const LIST_TIMEOUT_MS = 20_000

export interface NetworkServiceDeps {
  routers: {
    list(): { id: number; name: string }[]
    connection(id: number): { run: Run }
  }
  audit: AuditService
  /** Adresses de ce PC : le bloquer couperait Tapakila du routeur. */
  self: () => { macs: string[]; addresses: string[] }
}

type Target = Pick<AccessEntry, 'mac' | 'address'>

const isTrue = (value: string | undefined): boolean => value === 'true' || value === 'yes'
const macOf = (row: Row): string => (row['mac-address'] ?? '').toUpperCase()
/** Adresse donnée par le hotspot, sinon celle de l'appareil. */
const hostAddress = (row: Row): string => row['to-address'] || (row['address'] ?? '')

const ACCESS_TYPES: readonly AccessType[] = ['bypassed', 'blocked', 'regular']
const ACCESS_AUDIT: Record<AccessAction, AuditAction> = {
  enable: 'access.enable',
  disable: 'access.disable',
  remove: 'access.remove'
}

function toAccess(row: Row): AccessEntry {
  return {
    id: row['.id'] ?? '',
    name: row['comment'] ?? '',
    mac: macOf(row),
    address: row['address'] ?? '',
    // Type absent de la réponse : valeur d'usine du routeur.
    type: ACCESS_TYPES.find((type) => type === row['type']) ?? 'regular',
    enabled: !isTrue(row['disabled'])
  }
}

function toLease(row: Row): LeaseView {
  return {
    id: row['.id'] ?? '',
    name: row['comment'] || (row['host-name'] ?? ''),
    address: row['active-address'] || (row['address'] ?? ''),
    mac: macOf(row),
    fixed: !isTrue(row['dynamic']),
    lastSeen: durationSeconds(row['last-seen'] ?? '')
  }
}

/** Accès sans ticket ou bloqués, adresses DHCP et cookies d'un routeur. Rien n'est gardé sur le PC. */
export class NetworkService {
  constructor(private readonly deps: NetworkServiceDeps) {}

  async access(routerId: number): Promise<AccessEntry[]> {
    const rows = await this.print(routerId, BINDINGS, '.id,mac-address,address,type,comment,disabled')
    return rows.map(toAccess)
  }

  async leases(routerId: number): Promise<LeaseView[]> {
    const rows = await this.print(
      routerId,
      LEASES,
      '.id,address,active-address,mac-address,host-name,comment,dynamic,last-seen'
    )
    return rows.map(toLease).sort((a, b) => byAddress(a.address, b.address))
  }

  async cookies(routerId: number): Promise<HotspotCookie[]> {
    const rows = await this.print(routerId, COOKIES, '.id,user,mac-address,expires-in')
    return rows
      .map((row) => ({
        id: row['.id'] ?? '',
        user: row['user'] ?? '',
        mac: macOf(row),
        expiresIn: durationSeconds(row['expires-in'] ?? '')
      }))
      .sort((a, b) => a.user.localeCompare(b.user, 'fr', { numeric: true }))
  }

  /** Appareils à proposer pour un nouvel accès ; leur nom vient du serveur DHCP. */
  async devices(routerId: number): Promise<NetworkDevice[]> {
    const devices = new Map<string, NetworkDevice>()
    for (const row of await this.print(routerId, HOSTS, 'mac-address,address,to-address')) {
      devices.set(macOf(row), { mac: macOf(row), address: hostAddress(row), name: '' })
    }
    for (const { mac, address, name } of await this.leases(routerId)) {
      devices.set(mac, { mac, address: devices.get(mac)?.address || address, name })
    }
    devices.delete('')
    return [...devices.values()].sort((a, b) => byAddress(a.address, b.address))
  }

  async addAccess({ routerId, mac, type, name }: AccessAddInput): Promise<void> {
    const target = { mac, address: '' }
    if (type === 'blocked') this.protectSelf(target)
    const known = (await this.access(routerId)).find((entry) => entry.mac === mac)
    if (known) throw new AppError('ACCESS_EXISTS', known.name || known.mac)
    await this.run(routerId, `${BINDINGS}/add`, { 'mac-address': mac, type, comment: name })
    // Noté avant la suite : même si l'appareil ne peut pas être coupé tout de suite, l'accès existe.
    this.record('access.add', routerId, `${name}, ${mac}, ${type}`)
    await this.applyNow(routerId, target, type === 'blocked')
  }

  async changeAccess(input: { routerId: number; id: string; mac: string; address: string; action: AccessAction }): Promise<void> {
    const { routerId, id, action } = input
    const entry = (await this.access(routerId)).find((e) => e.id === id && e.mac === input.mac && e.address === input.address)
    // Numéro repris par une autre ligne depuis l'affichage.
    if (!entry) throw new AppError('ITEM_GONE')
    const blocks = action === 'enable' && entry.type === 'blocked'
    if (blocks) this.protectSelf(entry)
    if (action === 'remove') await removeRow(this.runner(routerId), BINDINGS, id)
    else await this.run(routerId, `${BINDINGS}/set`, { '.id': id, disabled: action === 'disable' ? 'yes' : 'no' })
    this.record(ACCESS_AUDIT[action], routerId, [entry.name, entry.mac || entry.address, entry.type].filter(Boolean).join(', '))
    await this.applyNow(routerId, entry, blocks)
  }

  /** Garder l'adresse actuelle d'un appareil, ou supprimer son bail fixe. */
  async changeLease({ routerId, id, mac, fixed }: { routerId: number; id: string; mac: string; fixed: boolean }): Promise<void> {
    const lease = (await this.leases(routerId)).find((l) => l.id === id)
    if (!lease || lease.mac !== mac || lease.fixed === fixed) throw new AppError('ITEM_GONE')
    if (fixed) await this.run(routerId, `${LEASES}/make-static`, { numbers: id })
    else await removeRow(this.runner(routerId), LEASES, id)
    this.record(fixed ? 'lease.keep' : 'lease.release', routerId, [lease.name, lease.address, mac].filter(Boolean).join(', '))
  }

  async removeCookie({ routerId, id, user }: { routerId: number; id: string; user: string }): Promise<void> {
    const cookie = (await this.cookies(routerId)).find((c) => c.id === id && c.user === user)
    if (!cookie) throw new AppError('ITEM_GONE')
    await removeRow(this.runner(routerId), COOKIES, id)
    this.record('cookie.remove', routerId, `${user}, ${cookie.mac}`)
  }

  private protectSelf(target: Target): void {
    const { macs, addresses } = this.deps.self()
    const hit =
      target.mac === '' ? addresses.some((a) => addressIn(a, target.address)) : macs.includes(target.mac)
    if (hit) throw new AppError('ACCESS_SELF')
  }

  /**
   * Le routeur ne revoit l'accès d'un appareil qu'à son arrivée : retiré des hôtes, il revient aussitôt sous la
   * nouvelle règle. Bloqué, il perd aussi son cookie et sa session.
   */
  private async applyNow(routerId: number, target: Target, blocked: boolean): Promise<void> {
    const remove = async (table: string, rows: readonly Row[]): Promise<void> => {
      for (const row of rows) await removeRow(this.runner(routerId), table, row['.id'] ?? '')
    }
    const byMac = (mac: string): RunOptions => ({ query: [`?mac-address=${mac}`] })
    const hosts =
      target.mac !== ''
        ? await this.print(routerId, HOSTS, '.id,mac-address', byMac(target.mac))
        : (await this.print(routerId, HOSTS, '.id,mac-address,address,to-address')).filter((row) =>
            [row['address'], row['to-address']].some((a) => a !== undefined && addressIn(a, target.address))
          )
    if (blocked) {
      const macs = target.mac === '' ? new Set(hosts.map(macOf)) : [target.mac]
      for (const mac of macs) {
        await remove(COOKIES, await this.print(routerId, COOKIES, '.id', byMac(mac)))
        await remove(ACTIVE, await this.print(routerId, ACTIVE, '.id', byMac(mac)))
      }
    }
    await remove(HOSTS, hosts)
  }

  private record(action: AuditAction, routerId: number, target: string): void {
    const router = this.deps.routers.list().find((r) => r.id === routerId)
    this.deps.audit.record(action, `${target} (${router?.name ?? routerId})`)
  }

  private print(routerId: number, table: string, fields: string, opts: RunOptions = {}): Promise<Row[]> {
    return this.run(routerId, `${table}/print`, { '.proplist': fields }, { timeoutMs: LIST_TIMEOUT_MS, ...opts })
  }

  private runner(routerId: number): Run {
    return (command, params, opts) => this.run(routerId, command, params, opts)
  }

  private async run(routerId: number, command: string, params: Params = {}, opts: RunOptions = {}): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(routerId).run(command, params, opts)
    } catch (err) {
      throw routerError(err)
    }
  }
}
