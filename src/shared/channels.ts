// Liste fermée des canaux IPC : rien d'autre n'est exposé à l'interface.

/** Appels avec réponse (`ipcRenderer.invoke`). */
export const INVOKE = {
  appInfo: 'app:info',
  appQuit: 'app:quit',
  windowControl: 'window:control',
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
  routersReconnect: 'routers:reconnect'
} as const

/** Messages sans réponse (`ipcRenderer.send`). */
export const SEND = {
  authActivity: 'auth:activity'
} as const

/** Événements poussés par le processus principal vers l'interface. */
export const EVENTS = {
  routerStatus: 'routers:status',
  authLocked: 'auth:locked'
} as const
