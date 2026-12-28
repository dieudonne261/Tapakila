// Preload (sandbox) : expose la liste fermée des canaux, rien d'autre.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MikroApi } from '../shared/api'
import { EVENTS, INVOKE, SEND } from '../shared/channels'
import type { Result } from '../shared/result'

type Invoke<I, O> = (input: I) => Promise<Result<O>>

function invoke<I = void, O = unknown>(channel: string): Invoke<I, O> {
  return (input) => ipcRenderer.invoke(channel, input) as Promise<Result<O>>
}

function subscribe<T>(channel: string) {
  return (cb: (payload: T) => void): (() => void) => {
    const listener = (_event: IpcRendererEvent, payload: T): void => cb(payload)
    ipcRenderer.on(channel, listener)
    return () => {
      ipcRenderer.removeListener(channel, listener)
    }
  }
}

const api: MikroApi = {
  app: {
    info: invoke(INVOKE.appInfo),
    quit: invoke(INVOKE.appQuit),
    fonts: invoke(INVOKE.appFonts),
    openSite: invoke(INVOKE.appOpenSite)
  },
  data: {
    export: invoke(INVOKE.dataExport),
    pick: invoke(INVOKE.dataPick),
    import: invoke(INVOKE.dataImport),
    reset: invoke(INVOKE.dataReset)
  },
  update: {
    state: invoke(INVOKE.updateState),
    check: invoke(INVOKE.updateCheck),
    install: invoke(INVOKE.updateInstall)
  },
  auth: {
    state: invoke(INVOKE.authState),
    setup: invoke(INVOKE.authSetup),
    login: invoke(INVOKE.authLogin),
    lock: invoke(INVOKE.authLock),
    changePassword: invoke(INVOKE.authChangePassword),
    activity: () => ipcRenderer.send(SEND.authActivity)
  },
  settings: {
    get: invoke(INVOKE.settingsGet),
    set: invoke(INVOKE.settingsSet)
  },
  business: {
    logo: invoke(INVOKE.businessLogo),
    chooseLogo: invoke(INVOKE.businessChooseLogo),
    removeLogo: invoke(INVOKE.businessRemoveLogo)
  },
  routers: {
    list: invoke(INVOKE.routersList),
    create: invoke(INVOKE.routersCreate),
    update: invoke(INVOKE.routersUpdate),
    remove: invoke(INVOKE.routersRemove),
    test: invoke(INVOKE.routersTest),
    statuses: invoke(INVOKE.routersStatuses),
    reconnect: invoke(INVOKE.routersReconnect),
    setTicketInfo: invoke(INVOKE.routersTicketInfo)
  },
  profiles: {
    list: invoke(INVOKE.profilesList),
    create: invoke(INVOKE.profilesCreate),
    update: invoke(INVOKE.profilesUpdate),
    remove: invoke(INVOKE.profilesRemove),
    copy: invoke(INVOKE.profilesCopy)
  },
  tickets: {
    batches: invoke(INVOKE.ticketsBatches),
    codes: invoke(INVOKE.ticketsCodes),
    create: invoke(INVOKE.ticketsCreate),
    resume: invoke(INVOKE.ticketsResume),
    cancel: invoke(INVOKE.ticketsCancel)
  },
  active: {
    list: invoke(INVOKE.activeList),
    disabled: invoke(INVOKE.activeDisabled),
    hosts: invoke(INVOKE.activeHosts),
    disconnect: invoke(INVOKE.activeDisconnect),
    ticket: invoke(INVOKE.activeTicket),
    removeHost: invoke(INVOKE.activeRemoveHost)
  },
  monitor: {
    clients: invoke(INVOKE.monitorClients),
    traffic: invoke(INVOKE.monitorTraffic)
  },
  network: {
    access: invoke(INVOKE.networkAccess),
    leases: invoke(INVOKE.networkLeases),
    cookies: invoke(INVOKE.networkCookies),
    devices: invoke(INVOKE.networkDevices),
    addAccess: invoke(INVOKE.networkAddAccess),
    changeAccess: invoke(INVOKE.networkChangeAccess),
    changeLease: invoke(INVOKE.networkChangeLease),
    removeCookie: invoke(INVOKE.networkRemoveCookie)
  },
  pppoe: {
    subscribers: invoke(INVOKE.pppoeSubscribers),
    connections: invoke(INVOKE.pppoeConnections),
    profiles: invoke(INVOKE.pppoeProfiles),
    pools: invoke(INVOKE.pppoePools),
    create: invoke(INVOKE.pppoeCreate),
    update: invoke(INVOKE.pppoeUpdate),
    setEnabled: invoke(INVOKE.pppoeSetEnabled),
    remove: invoke(INVOKE.pppoeRemove),
    disconnect: invoke(INVOKE.pppoeDisconnect),
    saveProfile: invoke(INVOKE.pppoeSaveProfile),
    removeProfile: invoke(INVOKE.pppoeRemoveProfile),
    late: invoke(INVOKE.pppoeLate),
    pay: invoke(INVOKE.pppoePay),
    payments: invoke(INVOKE.pppoePayments),
    cancelPayment: invoke(INVOKE.pppoeCancelPayment)
  },
  sales: {
    report: invoke(INVOKE.salesReport),
    cancel: invoke(INVOKE.salesCancel),
    silentProfiles: invoke(INVOKE.salesSilent),
    export: invoke(INVOKE.salesExport)
  },
  cash: {
    state: invoke(INVOKE.cashState),
    refresh: invoke(INVOKE.cashRefresh),
    open: invoke(INVOKE.cashOpen),
    move: invoke(INVOKE.cashMove),
    removeMovement: invoke(INVOKE.cashRemoveMovement),
    close: invoke(INVOKE.cashClose),
    history: invoke(INVOKE.cashHistory),
    setRouters: invoke(INVOKE.cashSetRouters),
    print: invoke(INVOKE.cashPrint)
  },
  print: {
    prepare: invoke(INVOKE.printPrepare),
    sample: invoke(INVOKE.printSample),
    print: invoke(INVOKE.printPrint),
    save: invoke(INVOKE.printSave)
  },
  on: {
    updateChanged: subscribe(EVENTS.updateChanged),
    salesChanged: subscribe(EVENTS.salesChanged),
    ticketProgress: subscribe(EVENTS.ticketProgress),
    routerStatus: subscribe(EVENTS.routerStatus),
    authLocked: subscribe(EVENTS.authLocked)
  }
}

contextBridge.exposeInMainWorld('mikro', api)
