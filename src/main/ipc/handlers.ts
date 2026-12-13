import type { AppInfo } from '../../shared/api'
import { INVOKE, SEND } from '../../shared/channels'
import { ChangePasswordSchema, LoginSchema, SettingsPatchSchema, SetupSchema } from '../../shared/schemas'
import type { AuthService } from '../auth/auth-service'
import type { SettingsService } from '../settings/settings-service'
import type { IpcRegistry } from './registry'

export interface IpcDeps {
  appInfo: AppInfo
  settings: SettingsService
  /** Active ou coupe Mica sur la fenêtre (déjà combiné avec la prise en charge par Windows). */
  applyMica: (on: boolean) => void
  auth?: AuthService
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

  const auth = deps.auth
  if (auth) {
    reg.handle(INVOKE.authState, null, () => auth.state(), { public: true })
    reg.handle(INVOKE.authSetup, SetupSchema, (input) => auth.setup(input), { public: true })
    reg.handle(INVOKE.authLogin, LoginSchema, (input) => auth.login(input), { public: true })
    reg.handle(INVOKE.authLock, null, () => auth.lock())
    reg.handle(INVOKE.authChangePassword, ChangePasswordSchema, (input) => auth.changePassword(input))
    // Seule l'activité du gérant prolonge la session (jamais les rafraîchissements automatiques).
    reg.on(SEND.authActivity, () => auth.touch())
  }
}
