import type { ProfileCopyResult, ProfileInput, ProfileView } from '../../shared/api'
import { ProfileInputSchema } from '../../shared/schemas'
import type { AuditService } from '../audit/audit-service'
import { AppError } from '../errors'
import type { Params, Row, RunOptions } from '../routeros/client'
import { blockedFeatures, deviceModeError } from '../routeros/device-mode'
import { routerError } from '../routeros/errors'
import { buildMonitor, buildOnLogin, parseOnLogin } from './profile-script'

const PROFILES = '/ip/hotspot/user/profile'
const SCHEDULERS = '/system/scheduler'
const MONITOR_COMMENT = 'Monitor Profile '

export interface ProfileServiceDeps {
  /** Routeurs enregistrés : nom pour le journal, connexion suivie. */
  routers: {
    list(): { id: number; name: string }[]
    connection(id: number): { run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]> }
  }
  audit: AuditService
}

const isMonitor = (row: Row): boolean => (row['comment'] ?? '').startsWith(MONITOR_COMMENT)

function toView(row: Row, schedulers: readonly Row[]): ProfileView {
  const script = parseOnLogin(row['on-login'] ?? '')
  const name = row['name'] ?? ''
  const shared = Number(row['shared-users'] ?? '1')
  return {
    id: row['.id'] ?? '',
    name,
    rateLimit: row['rate-limit'] ?? '',
    // « unlimited » n'est pas un nombre.
    sharedUsers: Number.isInteger(shared) ? shared : null,
    expire: script.expire,
    validity: script.validity,
    price: script.price,
    lockMac: script.lockMac,
    isDefault: row['default'] === 'true',
    script: script.origin,
    monitored: schedulers.some((s) => s['name'] === name && isMonitor(s) && s['disabled'] !== 'true')
  }
}

function profileParams(input: ProfileInput, secondPrice: string): Params {
  return {
    name: input.name,
    'rate-limit': input.rateLimit,
    'shared-users': input.sharedUsers ?? 'unlimited',
    'on-login': buildOnLogin(input, secondPrice)
  }
}

/** Profils hotspot : lus et écrits directement sur le routeur, seule source. */
export class ProfileService {
  constructor(private readonly deps: ProfileServiceDeps) {}

  async list(routerId: number): Promise<ProfileView[]> {
    const profiles = await this.run(routerId, `${PROFILES}/print`)
    const schedulers = await this.schedulers(routerId)
    return profiles
      .map((row) => toView(row, schedulers))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true, sensitivity: 'base' }))
  }

  create(routerId: number, input: ProfileInput): Promise<ProfileView> {
    return this.add(routerId, input, '0')
  }

  async update(routerId: number, id: string, input: ProfileInput): Promise<ProfileView> {
    const rows = await this.run(routerId, `${PROFILES}/print`)
    const current = rows.find((row) => row['.id'] === id)
    if (!current) throw new AppError('NOT_FOUND')
    if (rows.some((row) => row['.id'] !== id && row['name'] === input.name)) throw new AppError('PROFILE_EXISTS')

    const oldName = current['name'] ?? ''
    const { secondPrice } = parseOnLogin(current['on-login'] ?? '')
    await this.checkMode(routerId, input)
    // Seuls nos champs sont envoyés : pool d'adresses, file parente et autres réglages restent en place.
    await this.run(routerId, `${PROFILES}/set`, { '.id': id, ...profileParams(input, secondPrice) })
    await this.syncMonitor(routerId, oldName, input)
    this.record('profile.update', routerId, oldName === input.name ? input.name : `${oldName} → ${input.name}`)
    return this.view(routerId, input.name)
  }

  async remove(routerId: number, id: string): Promise<void> {
    const [profile] = await this.run(routerId, `${PROFILES}/print`, {}, [`?.id=${id}`])
    if (!profile) throw new AppError('NOT_FOUND')
    const name = profile['name'] ?? ''
    const users = await this.run(routerId, '/ip/hotspot/user/print', { '.proplist': '.id' }, [`?profile=${name}`])
    if (users.length > 0) throw new AppError('PROFILE_IN_USE', String(users.length))
    await this.run(routerId, `${PROFILES}/remove`, { '.id': id })
    this.record('profile.delete', routerId, name)
    try {
      await this.removeMonitor(routerId, name)
    } catch {
      // Le profil est supprimé : une tâche restante ne trouve plus aucun ticket, et sera reprise si le nom ressert.
    }
  }

  /** Copie un profil sur d'autres routeurs ; l'échec de l'un n'arrête pas les autres. */
  async copy(routerId: number, id: string, targets: number[]): Promise<ProfileCopyResult[]> {
    const [row] = await this.run(routerId, `${PROFILES}/print`, {}, [`?.id=${id}`])
    if (!row) throw new AppError('NOT_FOUND')
    const view = toView(row, [])
    // Le profil source peut venir d'ailleurs : mêmes règles que le formulaire avant d'écrire un script.
    const parsed = ProfileInputSchema.safeParse({
      name: view.name,
      rateLimit: view.rateLimit,
      sharedUsers: view.sharedUsers,
      expire: view.expire,
      validity: view.validity,
      price: view.price ?? 0,
      lockMac: view.lockMac
    })
    if (!parsed.success) throw new AppError('INVALID_INPUT', parsed.error.issues.map((i) => i.path.join('.')).join(', '))
    const { secondPrice } = parseOnLogin(row['on-login'] ?? '')
    const unique = [...new Set(targets)].filter((target) => target !== routerId)
    return Promise.all(
      unique.map(async (target): Promise<ProfileCopyResult> => {
        try {
          await this.add(target, parsed.data, secondPrice)
          return { routerId: target, ok: true }
        } catch (err) {
          if (!(err instanceof AppError)) return { routerId: target, ok: false, code: 'INTERNAL' }
          return { routerId: target, ok: false, code: err.code, ...(err.detail === undefined ? {} : { detail: err.detail }) }
        }
      })
    )
  }

  private async add(routerId: number, input: ProfileInput, secondPrice: string): Promise<ProfileView> {
    const same = await this.run(routerId, `${PROFILES}/print`, {}, [`?name=${input.name}`])
    if (same.length > 0) throw new AppError('PROFILE_EXISTS')
    await this.checkMode(routerId, input)
    // La tâche d'abord : si le routeur la refuse, aucun profil sans expiration n'est créé.
    await this.syncMonitor(routerId, input.name, input)
    try {
      await this.run(routerId, `${PROFILES}/add`, profileParams(input, secondPrice))
    } catch (err) {
      await this.removeMonitor(routerId, input.name).catch(() => undefined)
      throw err
    }
    this.record('profile.create', routerId, input.name)
    return this.view(routerId, input.name)
  }

  private async view(routerId: number, name: string): Promise<ProfileView> {
    const [row] = await this.run(routerId, `${PROFILES}/print`, {}, [`?name=${name}`])
    if (!row) throw new AppError('NOT_FOUND')
    return toView(row, await this.schedulers(routerId))
  }

  private schedulers(routerId: number): Promise<Row[]> {
    return this.run(routerId, `${SCHEDULERS}/print`, { '.proplist': '.id,name,comment,disabled' })
  }

  private async monitor(routerId: number, name: string): Promise<Row | undefined> {
    return (await this.schedulers(routerId)).find((row) => row['name'] === name && isMonitor(row))
  }

  /** Avant toute écriture : un RouterOS 7 bloqué accepterait la tâche d'expiration, mais la créerait désactivée. */
  private async checkMode(routerId: number, input: ProfileInput): Promise<void> {
    if (input.expire === 'none') return
    const blocked = await blockedFeatures((command) => this.run(routerId, command))
    if (blocked.length > 0) throw deviceModeError(blocked)
  }

  private async syncMonitor(routerId: number, oldName: string, input: ProfileInput): Promise<void> {
    if (input.expire === 'none') return this.removeMonitor(routerId, oldName)
    const existing = (await this.monitor(routerId, oldName)) ?? (await this.monitor(routerId, input.name))
    const params: Params = {
      name: input.name,
      'start-time': '00:00:00',
      interval: '00:02:00',
      'on-event': buildMonitor(input),
      // Le strict nécessaire : RouterOS refuse une tâche qui a plus de droits que son auteur.
      policy: 'read,write',
      disabled: false,
      comment: MONITOR_COMMENT + input.name
    }
    if (existing) await this.run(routerId, `${SCHEDULERS}/set`, { '.id': existing['.id'] ?? '', ...params })
    else await this.run(routerId, `${SCHEDULERS}/add`, params)
  }

  private async removeMonitor(routerId: number, name: string): Promise<void> {
    const existing = await this.monitor(routerId, name)
    if (existing) await this.run(routerId, `${SCHEDULERS}/remove`, { '.id': existing['.id'] ?? '' })
  }

  private record(action: 'profile.create' | 'profile.update' | 'profile.delete', routerId: number, name: string): void {
    const router = this.deps.routers.list().find((r) => r.id === routerId)?.name ?? String(routerId)
    this.deps.audit.record(action, `${name} (${router})`)
  }

  private async run(routerId: number, command: string, params: Params = {}, query: string[] = []): Promise<Row[]> {
    try {
      return await this.deps.routers.connection(routerId).run(command, params, { query })
    } catch (err) {
      throw routerError(err)
    }
  }
}
