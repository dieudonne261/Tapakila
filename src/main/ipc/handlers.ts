import type { AppInfo } from '../../shared/api'
import { INVOKE } from '../../shared/channels'
import { SettingsPatchSchema } from '../../shared/schemas'
import type { SettingsService } from '../settings/settings-service'
import type { IpcRegistry } from './registry'

export interface IpcDeps {
  appInfo: AppInfo
  settings: SettingsService
  /** Active ou coupe Mica sur la fenêtre (déjà combiné avec la prise en charge par Windows). */
  applyMica: (on: boolean) => void
}

/** Branche les gestionnaires de la liste fermée `INVOKE` / `SEND`. */
export function registerIpc(reg: IpcRegistry, deps: IpcDeps): void {
  reg.handle(INVOKE.appInfo, null, () => deps.appInfo, { public: true })
  // Public : l'écran de connexion affiche le nom de l'entreprise.
  reg.handle(INVOKE.settingsGet, null, () => deps.settings.get(), { public: true })
  reg.handle(INVOKE.settingsSet, SettingsPatchSchema, (patch) => {
    const settings = deps.settings.set(patch)
    deps.applyMica(settings.mica && deps.appInfo.micaSupported)
    return settings
  })
}
