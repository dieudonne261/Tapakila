// Liste fermée des canaux IPC : rien d'autre n'est exposé à l'interface.

/** Appels avec réponse (`ipcRenderer.invoke`). */
export const INVOKE = {
  appInfo: 'app:info',
  appQuit: 'app:quit',
  authState: 'auth:state',
  authSetup: 'auth:setup',
  authLogin: 'auth:login',
  authLock: 'auth:lock',
  authChangePassword: 'auth:change-password',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  routersList: 'routers:list',
  routersCreate: 'routers:create',
  routersUpdate: 'routers:update',
  routersRemove: 'routers:remove',
  routersTest: 'routers:test',
  routersStatuses: 'routers:statuses',
  routersReconnect: 'routers:reconnect',
  routersTicketInfo: 'routers:ticket-info',
  profilesList: 'profiles:list',
  profilesCreate: 'profiles:create',
  profilesUpdate: 'profiles:update',
  profilesRemove: 'profiles:remove',
  profilesCopy: 'profiles:copy',
  ticketsBatches: 'tickets:batches',
  ticketsCodes: 'tickets:codes',
  ticketsCreate: 'tickets:create',
  ticketsResume: 'tickets:resume',
  ticketsCancel: 'tickets:cancel',
  activeList: 'active:list',
  activeDisabled: 'active:disabled',
  activeHosts: 'active:hosts',
  activeDisconnect: 'active:disconnect',
  activeTicket: 'active:ticket',
  activeRemoveHost: 'active:remove-host',
  monitorClients: 'monitor:clients',
  monitorTraffic: 'monitor:traffic',
  networkAccess: 'network:access',
  networkLeases: 'network:leases',
  networkCookies: 'network:cookies',
  networkDevices: 'network:devices',
  networkAddAccess: 'network:add-access',
  networkChangeAccess: 'network:change-access',
  networkChangeLease: 'network:change-lease',
  networkRemoveCookie: 'network:remove-cookie',
  salesReport: 'sales:report',
  salesCancel: 'sales:cancel',
  salesSilent: 'sales:silent-profiles',
  salesExport: 'sales:export',
  cashState: 'cash:state',
  cashRefresh: 'cash:refresh',
  cashOpen: 'cash:open',
  cashMove: 'cash:move',
  cashRemoveMovement: 'cash:remove-movement',
  cashClose: 'cash:close',
  cashHistory: 'cash:history',
  cashSetRouters: 'cash:set-routers',
  cashPrint: 'cash:print',
  printPrepare: 'print:prepare',
  printPrint: 'print:print',
  printSave: 'print:save'
} as const

/** Messages sans réponse (`ipcRenderer.send`). */
export const SEND = {
  authActivity: 'auth:activity'
} as const

/** Événements poussés par le processus principal vers l'interface. */
export const EVENTS = {
  routerStatus: 'routers:status',
  authLocked: 'auth:locked',
  ticketProgress: 'tickets:progress',
  salesChanged: 'sales:changed'
} as const
