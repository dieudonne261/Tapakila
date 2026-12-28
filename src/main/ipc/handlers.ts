import type { AppInfo, LocalFont, ThemeMode } from '../../shared/api'
import { INVOKE, SEND } from '../../shared/channels'
import {
  AccessAddSchema,
  AccessChangeSchema,
  CashCloseSchema,
  CashHistorySchema,
  CashMoveSchema,
  CashOpenSchema,
  CashPrintSchema,
  CashRoutersSchema,
  ChangePasswordSchema,
  ClientDisconnectSchema,
  CookieRemoveSchema,
  HostRemoveSchema,
  IdSchema,
  ImportSchema,
  LeaseChangeSchema,
  LoginSchema,
  PaymentsSchema,
  PaySchema,
  PppDisconnectSchema,
  PppProfileRemoveSchema,
  PppProfileSaveSchema,
  PrintPrepareSchema,
  PrintSampleSchema,
  ProfileCopySchema,
  ProfileCreateSchema,
  ProfileRemoveSchema,
  ProfilesListSchema,
  ProfileUpdateSchema,
  RouterInputSchema,
  RouterTestSchema,
  RouterTicketInfoSchema,
  RouterUpdateSchema,
  SaleCancelSchema,
  SalesExportSchema,
  SalesQuerySchema,
  SettingsPatchSchema,
  SetupSchema,
  SubscriberCreateSchema,
  SubscriberEnableSchema,
  SubscriberRemoveSchema,
  SubscriberUpdateSchema,
  TicketActionSchema,
  TicketBatchSchema
} from '../../shared/schemas'
import type { ActiveService } from '../active/active-service'
import type { AuthService } from '../auth/auth-service'
import type { LogoService } from '../business/logo-service'
import type { CashService } from '../cash/cash-service'
import type { DataService } from '../data/data-service'
import { AppError } from '../errors'
import type { MonitorService } from '../monitor/monitor-service'
import type { NetworkService } from '../network/network-service'
import type { PaymentService } from '../pppoe/payment-service'
import type { PppoeService } from '../pppoe/pppoe-service'
import type { PrintService } from '../print/print-service'
import type { ProfileService } from '../profiles/profile-service'
import type { RouterService } from '../routers/router-service'
import type { SalesService } from '../sales/sales-service'
import type { SettingsService } from '../settings/settings-service'
import type { TicketService } from '../tickets/ticket-service'
import type { UpdateService } from '../update/update-service'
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
  /** Polices de ce PC à montrer dans l'interface. */
  fonts?: () => LocalFont[]
  openSite?: () => Promise<void>
  data?: Pick<DataService, 'export' | 'pick' | 'import' | 'reset'>
  /** Session ouverte avec ce mot de passe. */
  opened?: (password: string) => void
  logo?: LogoService
  auth?: AuthService
  routers?: RouterService
  profiles?: ProfileService
  tickets?: TicketService
  print?: PrintService
  active?: ActiveService
  monitor?: MonitorService
  network?: NetworkService
  pppoe?: PppoeService
  payments?: PaymentService
  sales?: SalesService
  update?: UpdateService
  cash?: CashService
}

/** Branche les gestionnaires de la liste fermée `INVOKE` / `SEND`. */
export function registerIpc(reg: IpcRegistry, deps: IpcDeps): void {
  reg.handle(INVOKE.appInfo, null, () => deps.appInfo, { public: true })
  // Public : quitter reste possible session verrouillée (comme Alt+F4).
  reg.handle(INVOKE.appQuit, null, () => deps.quit(), { public: true })
  const { fonts, openSite } = deps
  // Publics : les écrans de départ s'en servent aussi.
  if (fonts) reg.handle(INVOKE.appFonts, null, () => fonts(), { public: true })
  if (openSite) reg.handle(INVOKE.appOpenSite, null, () => openSite(), { public: true })
  // Public : l'écran de connexion affiche le nom de l'entreprise.
  reg.handle(INVOKE.settingsGet, null, () => deps.settings.get(), { public: true })
  reg.handle(INVOKE.settingsSet, SettingsPatchSchema, (patch) => {
    const settings = deps.settings.set(patch)
    deps.applyMica(settings.mica && deps.appInfo.micaSupported)
    if (patch.theme !== undefined) deps.applyTheme(settings.theme)
    return settings
  })

  const logo = deps.logo
  if (logo) {
    reg.handle(INVOKE.businessLogo, null, () => logo.url())
    reg.handle(INVOKE.businessChooseLogo, null, () => logo.choose())
    reg.handle(INVOKE.businessRemoveLogo, null, () => logo.remove())
  }

  const update = deps.update
  if (update) {
    reg.handle(INVOKE.updateState, null, () => update.state())
    reg.handle(INVOKE.updateCheck, null, () => update.check())
    reg.handle(INVOKE.updateInstall, null, () => update.install())
  }

  const auth = deps.auth
  if (auth) {
    reg.handle(INVOKE.authState, null, () => auth.state(), { public: true })
    reg.handle(INVOKE.authSetup, SetupSchema, (input) => auth.setup(input), { public: true })
    reg.handle(
      INVOKE.authLogin,
      LoginSchema,
      async (input) => {
        const state = await auth.login(input)
        deps.opened?.(input.password)
        return state
      },
      { public: true }
    )
    reg.handle(INVOKE.authLock, null, () => auth.lock())
    reg.handle(INVOKE.authChangePassword, ChangePasswordSchema, (input) => auth.changePassword(input))
    const { data } = deps
    if (data) {
      reg.handle(INVOKE.dataExport, LoginSchema, async (input) => {
        await auth.confirm(input)
        return data.export(input.password)
      })
      reg.handle(INVOKE.dataReset, LoginSchema, async (input) => {
        await auth.confirm(input)
        data.reset()
      })
      // Publics pour un PC neuf, où il n'y a pas encore de compte ; dès qu'il y en a un, la session doit être ouverte.
      const allowed = (): void => {
        if (auth.state().hasAccount && !auth.isUnlocked()) throw new AppError('LOCKED')
      }
      reg.handle(
        INVOKE.dataPick,
        null,
        () => {
          allowed()
          return data.pick()
        },
        { public: true }
      )
      reg.handle(
        INVOKE.dataImport,
        ImportSchema,
        async ({ password }) => {
          allowed()
          if (auth.state().hasAccount) await auth.confirm({ password: password ?? '' })
          await data.import()
        },
        { public: true }
      )
    }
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
    reg.handle(INVOKE.routersTicketInfo, RouterTicketInfoSchema, (input) => routers.setTicketInfo(input))
  }

  const profiles = deps.profiles
  if (profiles) {
    reg.handle(INVOKE.profilesList, ProfilesListSchema, ({ routerId }) => profiles.list(routerId))
    reg.handle(INVOKE.profilesCreate, ProfileCreateSchema, (i) => profiles.create(i.routerId, i.profile))
    reg.handle(INVOKE.profilesUpdate, ProfileUpdateSchema, (i) => profiles.update(i.routerId, i.id, i.profile))
    reg.handle(INVOKE.profilesRemove, ProfileRemoveSchema, (i) => profiles.remove(i.routerId, i.id))
    reg.handle(INVOKE.profilesCopy, ProfileCopySchema, (i) => profiles.copy(i.routerId, i.id, i.targets))
  }

  const tickets = deps.tickets
  if (tickets) {
    reg.handle(INVOKE.ticketsBatches, ProfilesListSchema, ({ routerId }) => tickets.batches(routerId))
    reg.handle(INVOKE.ticketsCodes, IdSchema, ({ id }) => tickets.tickets(id))
    reg.handle(INVOKE.ticketsCreate, TicketBatchSchema, (input) => tickets.create(input))
    reg.handle(INVOKE.ticketsResume, IdSchema, ({ id }) => tickets.resume(id))
    reg.handle(INVOKE.ticketsCancel, IdSchema, ({ id }) => tickets.cancel(id))
  }

  const active = deps.active
  if (active) {
    reg.handle(INVOKE.activeList, ProfilesListSchema, ({ routerId }) => active.list(routerId))
    reg.handle(INVOKE.activeDisabled, ProfilesListSchema, ({ routerId }) => active.disabled(routerId))
    reg.handle(INVOKE.activeHosts, ProfilesListSchema, ({ routerId }) => active.hosts(routerId))
    reg.handle(INVOKE.activeDisconnect, ClientDisconnectSchema, (input) => active.disconnect(input))
    reg.handle(INVOKE.activeTicket, TicketActionSchema, (input) => active.ticket(input))
    reg.handle(INVOKE.activeRemoveHost, HostRemoveSchema, (input) => active.removeHost(input))
  }

  const monitor = deps.monitor
  if (monitor) {
    reg.handle(INVOKE.monitorClients, ProfilesListSchema, ({ routerId }) => monitor.clients(routerId))
    reg.handle(INVOKE.monitorTraffic, ProfilesListSchema, ({ routerId }) => monitor.traffic(routerId))
  }

  const network = deps.network
  if (network) {
    reg.handle(INVOKE.networkAccess, ProfilesListSchema, ({ routerId }) => network.access(routerId))
    reg.handle(INVOKE.networkLeases, ProfilesListSchema, ({ routerId }) => network.leases(routerId))
    reg.handle(INVOKE.networkCookies, ProfilesListSchema, ({ routerId }) => network.cookies(routerId))
    reg.handle(INVOKE.networkDevices, ProfilesListSchema, ({ routerId }) => network.devices(routerId))
    reg.handle(INVOKE.networkAddAccess, AccessAddSchema, (input) => network.addAccess(input))
    reg.handle(INVOKE.networkChangeAccess, AccessChangeSchema, (input) => network.changeAccess(input))
    reg.handle(INVOKE.networkChangeLease, LeaseChangeSchema, (input) => network.changeLease(input))
    reg.handle(INVOKE.networkRemoveCookie, CookieRemoveSchema, (input) => network.removeCookie(input))
  }

  const pppoe = deps.pppoe
  if (pppoe) {
    reg.handle(INVOKE.pppoeSubscribers, ProfilesListSchema, ({ routerId }) => pppoe.subscribers(routerId))
    reg.handle(INVOKE.pppoeConnections, ProfilesListSchema, ({ routerId }) => pppoe.connections(routerId))
    reg.handle(INVOKE.pppoeProfiles, ProfilesListSchema, ({ routerId }) => pppoe.profiles(routerId))
    reg.handle(INVOKE.pppoePools, ProfilesListSchema, ({ routerId }) => pppoe.pools(routerId))
    reg.handle(INVOKE.pppoeCreate, SubscriberCreateSchema, (input) => pppoe.create(input))
    reg.handle(INVOKE.pppoeUpdate, SubscriberUpdateSchema, (input) => pppoe.update(input))
    reg.handle(INVOKE.pppoeSetEnabled, SubscriberEnableSchema, (input) => pppoe.setEnabled(input))
    reg.handle(INVOKE.pppoeRemove, SubscriberRemoveSchema, (input) => pppoe.remove(input))
    reg.handle(INVOKE.pppoeDisconnect, PppDisconnectSchema, (input) => pppoe.disconnect(input))
    reg.handle(INVOKE.pppoeSaveProfile, PppProfileSaveSchema, (input) => pppoe.saveProfile(input))
    reg.handle(INVOKE.pppoeRemoveProfile, PppProfileRemoveSchema, (input) => pppoe.removeProfile(input))
    reg.handle(INVOKE.pppoeLate, null, () => pppoe.late())
  }

  const payments = deps.payments
  if (payments) {
    reg.handle(INVOKE.pppoePay, PaySchema, (input) => payments.pay(input))
    reg.handle(INVOKE.pppoePayments, PaymentsSchema, (input) => payments.payments(input))
    reg.handle(INVOKE.pppoeCancelPayment, SaleCancelSchema, (input) => payments.cancel(input))
  }

  const sales = deps.sales
  if (sales) {
    reg.handle(INVOKE.salesReport, SalesQuerySchema, (query) => sales.report(query))
    reg.handle(INVOKE.salesCancel, SaleCancelSchema, (input) => sales.cancel(input))
    reg.handle(INVOKE.salesSilent, null, () => sales.silentProfiles())
    reg.handle(INVOKE.salesExport, SalesExportSchema, (input) => sales.export(input))
  }

  const cash = deps.cash
  if (cash) {
    reg.handle(INVOKE.cashState, null, () => cash.state())
    reg.handle(INVOKE.cashRefresh, null, () => cash.refresh())
    reg.handle(INVOKE.cashOpen, CashOpenSchema, (input) => cash.open(input))
    reg.handle(INVOKE.cashMove, CashMoveSchema, (input) => void cash.move(input))
    reg.handle(INVOKE.cashRemoveMovement, IdSchema, (input) => cash.removeMovement(input))
    reg.handle(INVOKE.cashClose, CashCloseSchema, (input) => cash.close(input))
    reg.handle(INVOKE.cashHistory, CashHistorySchema, (input) => cash.history(input))
    reg.handle(INVOKE.cashSetRouters, CashRoutersSchema, (input) => cash.setRouters(input))
    reg.handle(INVOKE.cashPrint, CashPrintSchema, (input) => cash.print(input))
  }

  const print = deps.print
  if (print) {
    reg.handle(INVOKE.printPrepare, PrintPrepareSchema, (input) => print.prepare(input))
    reg.handle(INVOKE.printSample, PrintSampleSchema, (input) => print.sample(input))
    reg.handle(INVOKE.printPrint, IdSchema, (input) => print.print(input))
    reg.handle(INVOKE.printSave, IdSchema, (input) => print.save(input))
  }
}
