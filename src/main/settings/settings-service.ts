import { THEME_MODES, type UiSettings } from '../../shared/api'
import type { DB } from '../db/database'
import { AppError } from '../errors'

// Nom et devise vides : demandés au gérant après la création de son compte.
const DEFAULTS: UiSettings = {
  mica: true,
  businessName: '',
  currency: '',
  theme: 'system',
  ticketContact: '',
  seenVersion: ''
}

/** Valeur enregistrée acceptable pour cette clé (même type que la valeur par défaut, thème connu). */
function isValid(key: keyof UiSettings, value: unknown): boolean {
  if (typeof value !== typeof DEFAULTS[key]) return false
  return key !== 'theme' || (THEME_MODES as readonly unknown[]).includes(value)
}

function isKey(key: string): key is keyof UiSettings {
  return Object.hasOwn(DEFAULTS, key)
}

/** Réglages de l'application : une valeur JSON par clé dans la table `settings`. */
export class SettingsService {
  constructor(private readonly db: DB) {}

  get(): UiSettings {
    const rows = this.db.prepare('select key, value from settings').all() as { key: string; value: string }[]
    const settings: Record<string, unknown> = { ...DEFAULTS }
    for (const row of rows) {
      if (!isKey(row.key)) continue
      try {
        const value: unknown = JSON.parse(row.value)
        if (isValid(row.key, value)) settings[row.key] = value
      } catch {
        // Valeur illisible : on garde la valeur par défaut.
      }
    }
    return settings as unknown as UiSettings
  }

  set(patch: Partial<UiSettings>): UiSettings {
    const upsert = this.db.prepare(
      'insert into settings(key, value) values (?, ?) on conflict(key) do update set value = excluded.value'
    )
    this.db.transaction(() => {
      if (patch.currency !== undefined) this.changeCurrency(this.get().currency, patch.currency)
      for (const [key, value] of Object.entries(patch)) {
        if (isKey(key) && value !== undefined) upsert.run(key, JSON.stringify(value))
      }
    })()
    return this.get()
  }

  /** Les routeurs qui avaient l'ancienne devise suivent ; les ventes déjà lues gardent la leur. */
  private changeCurrency(old: string, next: string): void {
    if (old === next) return
    if (this.db.prepare('select 1 from cash_sessions where closed_at is null').get()) throw new AppError('CURRENCY_LOCKED')
    this.db.prepare('update routers set currency = ? where currency = ?').run(next, old)
  }
}
