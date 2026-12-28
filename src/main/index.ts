import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, powerMonitor, safeStorage, session, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import { mkdirSync, readFileSync } from 'node:fs'
import { networkInterfaces, release } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import appIcon from '../../resources/icon.ico?asset'
import legacyLogo from '../../resources/logo-dede-services.png?asset'
import { EVENTS } from '../shared/channels'
import { SITE_URL } from '../shared/site'
import { ActiveService } from './active/active-service'
import { AuditService } from './audit/audit-service'
import { AuthService } from './auth/auth-service'
import { pickImage, toPng } from './business/logo-files'
import { LogoService } from './business/logo-service'
import { CashRepository } from './cash/cash-repository'
import { CashService } from './cash/cash-service'
import { prepareDatabaseFile, resolveDataDir } from './data-dir'
import { DataService } from './data/data-service'
import { eraseIfAsked, importIfAsked } from './data/requests'
import { adoptPasswords } from './data/transfer'
import { runDailyBackup } from './db/backup'
import { migrate, openDatabase, type DB } from './db/database'
import { MIGRATIONS } from './db/migrations'
import { findAptos, officeFonts } from './fonts/aptos'
import { registerIpc } from './ipc/handlers'
import { createIpcRegistry } from './ipc/registry'
import { createFileLogger, type Logger } from './logger'
import { MonitorService } from './monitor/monitor-service'
import { NetworkService } from './network/network-service'
import { PaymentService } from './pppoe/payment-service'
import { PppoeService } from './pppoe/pppoe-service'
import { SubscriberRepository } from './pppoe/subscriber-repository'
import { createPrintEngine } from './print/print-engine'
import { PrintService } from './print/print-service'
import { ProfileService } from './profiles/profile-service'
import { supportsMica } from './platform'
import { openSession } from './routeros/client'
import { RouterRepository } from './routers/router-repository'
import { RouterService } from './routers/router-service'
import { SalesRepository } from './sales/sales-repository'
import { SalesService } from './sales/sales-service'
import { SalesSync } from './sales/sales-sync'
import { createSafeStorageBox, type SecretBox } from './secrets/secret-box'
import { hardenApp } from './security'
import { SettingsService } from './settings/settings-service'
import { TicketRepository } from './tickets/ticket-repository'
import { TicketService } from './tickets/ticket-service'
import { isTrustedSender, type TrustedOrigins } from './trusted'
import { UpdateService } from './update/update-service'
import { applyWindowLook, createMainWindow } from './window'

// Mesure du démarrage : performance.now() compte depuis le lancement du processus.
const MODULE_LOADED_MS = performance.now()
const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000
/** Le temps que l'interface se referme sur le film du logo. */
const RESTART_AFTER_MS = 1300
const micaSupported = supportsMica(process.platform, release())
let mainWindow: BrowserWindow | null = null

// Avant tout accès aux données : dossier Tapakila, repris de MikroDede au premier lancement. Un dossier imposé
// par --user-data-dir (essais) est laissé tel quel.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', resolveDataDir(app.getPath('appData')))
app.setAppUserModelId('mg.dedeservices.tapakila')

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })
  void app.whenReady().then(start)
}

/** Cartes réseau de ce PC, relues à chaque demande : le Wi-Fi peut changer. */
function thisComputer(): { macs: string[]; addresses: string[] } {
  const cards = Object.values(networkInterfaces()).flatMap((card) => card ?? []).filter((c) => !c.internal)
  return { macs: cards.map((c) => c.mac.toUpperCase()), addresses: cards.map((c) => c.address) }
}

function openData(dataDir: string, logger: Logger): DB | null {
  try {
    mkdirSync(join(dataDir, 'data'), { recursive: true })
    const db = openDatabase(prepareDatabaseFile(join(dataDir, 'data')))
    migrate(db, MIGRATIONS)
    return db
  } catch (err) {
    logger.error('Ouverture de la base impossible', err)
    dialog.showErrorBox(
      'Tapakila',
      "La base de données n'a pas pu être ouverte. Détails dans le journal :\n" + join(dataDir, 'logs', 'tapakila.log')
    )
    return null
  }
}

async function start(): Promise<void> {
  const dataDir = app.getPath('userData')
  try {
    // Réinitialisation ou importation demandée avant la fermeture : rien n'est encore ouvert.
    const changed = eraseIfAsked(dataDir) || importIfAsked(dataDir)
    if (changed) await session.defaultSession.clearStorageData()
  } catch (err) {
    dialog.showErrorBox(
      'Tapakila',
      `Les données n'ont pas pu être remplacées : ${err instanceof Error ? err.message : String(err)}\nFermez les autres logiciels, puis rouvrez Tapakila : le travail reprendra.`
    )
    app.quit()
    return
  }
  const logger = createFileLogger(join(dataDir, 'logs'))
  process.on('uncaughtException', (err) => logger.error('Exception non gérée', err))
  process.on('unhandledRejection', (err) => logger.error('Promesse rejetée non gérée', err))

  const db = openData(dataDir, logger)
  if (!db) {
    app.quit()
    return
  }
  let secrets: SecretBox
  try {
    secrets = createSafeStorageBox(safeStorage)
  } catch (err) {
    logger.error('Chiffrement indisponible', err)
    dialog.showErrorBox(
      'Tapakila',
      "Le chiffrement de Windows est indisponible : les mots de passe des routeurs ne peuvent pas être protégés. L'application va se fermer."
    )
    db.close()
    app.quit()
    return
  }

  const backup = (): void => {
    runDailyBackup(db, join(dataDir, 'backups'), new Date())
      .then((path) => path && logger.info('Sauvegarde créée', { path }))
      .catch((err: unknown) => logger.error('Sauvegarde impossible', err))
  }
  backup()
  setInterval(backup, BACKUP_INTERVAL_MS).unref()

  // L'URL de dev n'est jamais prise en compte dans la version installée.
  const devUrl = app.isPackaged ? null : (process.env['ELECTRON_RENDERER_URL'] ?? null)
  const indexHtml = join(__dirname, '../renderer/index.html')
  const trusted: TrustedOrigins = {
    devOrigin: devUrl ? new URL(devUrl).origin : null,
    rendererFileUrl: pathToFileURL(indexHtml).href
  }
  hardenApp(trusted)
  // Pas de menu par défaut d'Electron : ses raccourcis (Ctrl+Maj+I console, Ctrl+R, zoom) resteraient actifs
  // sous la barre de titre masquée, y compris sur l'écran de connexion.
  Menu.setApplicationMenu(null)

  const settings = new SettingsService(db)
  const audit = new AuditService(db)
  const auth = new AuthService(db, audit)
  let micaActive = settings.get().mica && micaSupported
  // Thème choisi (Système, Clair, Sombre) : fenêtre, boutons natifs et interface (prefers-color-scheme) le suivent.
  nativeTheme.themeSource = settings.get().theme
  const routers = new RouterService({
    repo: new RouterRepository(db),
    secrets,
    audit,
    open: (t) => openSession({ host: t.host, port: t.port, tls: t.useTls, username: t.username, password: t.password })
  })
  const profiles = new ProfileService({ routers, audit })
  const ticketRepo = new TicketRepository(db)
  const active = new ActiveService({ routers, batches: ticketRepo, audit })
  const tickets = new TicketService({ repo: ticketRepo, routers, profiles, audit, logger })
  const logo = new LogoService({ db, legacy: () => readFileSync(legacyLogo), pick: () => pickImage(mainWindow), toPng })
  const engine = createPrintEngine({ logo: () => logo.png(), parent: () => mainWindow })
  const print = new PrintService({ tickets, routers, settings, engine })
  const salesRepo = new SalesRepository(db)
  const salesSync = new SalesSync({ repo: salesRepo, routers, batches: ticketRepo, logger })
  const salesChanged = (): void => mainWindow?.webContents.send(EVENTS.salesChanged)
  const sales = new SalesService({
    repo: salesRepo,
    sync: salesSync,
    routers,
    profiles,
    settings,
    engine,
    audit,
    changed: salesChanged
  })

  const cash = new CashService({ repo: new CashRepository(db), sync: salesSync, settings, engine, audit })
  const subscribers = new SubscriberRepository(db)
  const payments = new PaymentService({ repo: subscribers, cash, audit, transaction: (run) => db.transaction(run)() })

  // Seule la version installée se met à jour ; le dépôt est public, aucune clé n'est nécessaire.
  if (app.isPackaged) autoUpdater.logger = null
  const update = new UpdateService({ updater: app.isPackaged ? autoUpdater : null, logger })
  update.on('changed', (state) => mainWindow?.webContents.send(EVENTS.updateChanged, state))
  update.start()

  // Fermeture : arrêter les connexions aux routeurs, puis fermer la base.
  let quitting = false
  app.on('will-quit', (event) => {
    if (quitting) return
    quitting = true
    update.stop()
    event.preventDefault()
    // Un envoi de tickets en cours s'arrête et enregistre ce qu'il a créé ; couper la connexion libère sa commande.
    // La base se ferme après tous, même si l'un échoue.
    void Promise.allSettled([tickets.stop(), salesSync.stop(), routers.stopAll()]).then((results) => {
      for (const r of results) if (r.status === 'rejected') logger.error('Arrêt du logiciel', r.reason)
      db.close()
      // Tour suivant : pendant l'annonce de la fermeture, Electron ignore app.quit() et le processus resterait ouvert.
      setImmediate(() => app.quit())
    })
  })

  const registry = createIpcRegistry({
    ipcMain,
    isUnlocked: () => auth.isUnlocked(),
    isTrustedSender: (url) => isTrustedSender(url, trusted),
    logger
  })
  registerIpc(registry, {
    appInfo: { version: app.getVersion(), micaSupported },
    settings,
    applyMica: (on) => {
      micaActive = on
      if (mainWindow) applyWindowLook(mainWindow, nativeTheme.shouldUseDarkColors, micaActive)
    },
    // nativeTheme émet alors 'updated', qui remet la fenêtre au bon thème (plus bas).
    applyTheme: (theme) => {
      nativeTheme.themeSource = theme
    },
    quit: () => app.quit(),
    fonts: () => findAptos(officeFonts()),
    openSite: () => shell.openExternal(SITE_URL),
    data: new DataService({
      db,
      secrets,
      dataDir,
      latest: MIGRATIONS.at(-1)!.version,
      parent: () => mainWindow,
      restart: () =>
        void setTimeout(() => {
          app.relaunch()
          app.quit()
        }, RESTART_AFTER_MS)
    }),
    opened: (password) => {
      adoptPasswords(db, secrets, password)
        .then((ids) => routers.renew(ids))
        .catch((err: unknown) => logger.error('Mots de passe importés illisibles', err))
    },
    logo,
    auth,
    routers,
    profiles,
    tickets,
    print,
    active,
    monitor: new MonitorService({ routers }),
    network: new NetworkService({ routers, audit, self: thisComputer }),
    sales,
    cash,
    update,
    pppoe: new PppoeService({ repo: subscribers, cash, routers, audit }),
    payments
  })

  // Verrouillage : prévenir l'interface ; verrouiller aussi avec la session Windows et la mise en veille.
  auth.on('locked', (state) => {
    print.clear()
    mainWindow?.webContents.send(EVENTS.authLocked, state)
  })
  powerMonitor.on('lock-screen', () => auth.lock())
  powerMonitor.on('suspend', () => auth.lock())

  // Les connexions démarrent sans attendre le déverrouillage ; l'interface reçoit chaque changement d'état.
  routers.on('status', (status) => mainWindow?.webContents.send(EVENTS.routerStatus, status))
  tickets.on('progress', (batch) => mainWindow?.webContents.send(EVENTS.ticketProgress, batch))
  // Journal : une ligne par changement (pas une par tentative de reconnexion).
  const lastLogged = new Map<number, string>()
  routers.on('status', (status) => {
    const key =
      status.state === 'online' ? 'online' : status.state === 'offline' ? (status.lastError ?? 'offline') : null
    if (key === null || lastLogged.get(status.id) === key) return
    if (key === 'online') {
      if (lastLogged.has(status.id)) logger.info('Routeur en ligne', { id: status.id })
    } else {
      logger.warn('Routeur hors ligne', { id: status.id, code: key })
    }
    lastLogged.set(status.id, key)
  })
  salesSync.on('changed', salesChanged)
  salesSync.start()
  routers.startAll()

  mainWindow = createMainWindow({
    micaActive,
    dark: nativeTheme.shouldUseDarkColors,
    preloadPath: join(__dirname, '../preload/index.js'),
    devUrl,
    indexHtml,
    iconPath: appIcon
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })
  // Premier affichage seulement (un rechargement en développement ne compte pas).
  mainWindow.webContents.once('did-finish-load', () => {
    logger.info('Démarrage', {
      ms: Math.round(performance.now()),
      depuisModule: Math.round(performance.now() - MODULE_LOADED_MS)
    })
  })
  nativeTheme.on('updated', () => {
    if (mainWindow) applyWindowLook(mainWindow, nativeTheme.shouldUseDarkColors, micaActive)
  })
}

app.on('window-all-closed', () => app.quit())
