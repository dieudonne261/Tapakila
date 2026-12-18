import type { AppInfo, ThemeMode, WindowAction } from '../../shared/api'
import { INVOKE, SEND } from '../../shared/channels'
import {
  ChangePasswordSchema,
  IdSchema,
  LoginSchema,
  RouterInputSchema,
  RouterTestSchema,
  RouterUpdateSchema,
  SettingsPatchSchema,
  SetupSchema,
  WindowActionSchema
} from '../../shared/schemas'
import type { AuthService } from '../auth/auth-service'
import type { RouterService } from '../routers/router-service'
import type { SettingsService } from '../settings/settings-service'
import type { IpcRegistry } from './registry'

export interface IpcDeps {
  appInfo: AppInfo
  settings: SettingsService
  /** Active ou coupe Mica sur la fenêtre (déjà combiné avec la prise en charge par Windows). */
  applyMica: (on: boolean) => void
  /** Applique le thème à la fenêtre et à l'interface (nativeTheme.themeSource). */
  applyTheme: (theme: ThemeMode) => void
  /** Ferme l'application (menu Fichier › Quitter). */
  quit: () => void
  /** Réduire, quitter le plein écran ou fermer la fenêtre (boutons affichés en plein écran). */
  windowControl: (action: WindowAction) => void
  auth?: AuthService
  routers?: RouterService
}

/** Branche les gestionnaires de la liste fermée `INVOKE` / `SEND`. */
export function registerIpc(reg: IpcRegistry, deps: IpcDeps): void {
  reg.handle(INVOKE.appInfo, null, () => deps.appInfo, { public: true })
  // Public : quitter reste possible session verrouillée (comme Alt+F4).
  reg.handle(INVOKE.appQuit, null, () => deps.quit(), { public: true })
  // Public aussi : en plein écran, l'écran de connexion garde ses boutons de fenêtre.
  reg.handle(INVOKE.windowControl, WindowActionSchema, (action) => deps.windowControl(action), { public: true })
  // Public : l'écran de connexion affiche le nom de l'entreprise.
  reg.handle(INVOKE.settingsGet, null, () => deps.settings.get(), { public: true })
  reg.handle(INVOKE.settingsSet, SettingsPatchSchema, (patch) => {
    const settings = deps.settings.set(patch)
    deps.applyMica(settings.mica && deps.appInfo.micaSupported)
    if (patch.theme !== undefined) deps.applyTheme(settings.theme)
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

  const routers = deps.routers
  if (routers) {
    reg.handle(INVOKE.routersList, null, () => routers.list())
    reg.handle(INVOKE.routersCreate, RouterInputSchema, (input) => routers.create(input))
    reg.handle(INVOKE.routersUpdate, RouterUpdateSchema, (input) => routers.update(input))
    reg.handle(INVOKE.routersRemove, IdSchema, ({ id }) => routers.remove(id))
    reg.handle(INVOKE.routersTest, RouterTestSchema, (input) => routers.test(input))
    reg.handle(INVOKE.routersStatuses, null, () => routers.statuses())
    reg.handle(INVOKE.routersReconnect, IdSchema, ({ id }) => routers.reconnect(id))
  }
}
