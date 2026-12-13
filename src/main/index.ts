import { app, BrowserWindow, dialog, ipcMain, nativeTheme, powerMonitor } from 'electron'
import { mkdirSync } from 'node:fs'
import { release } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { EVENTS } from '../shared/channels'
import { AuditService } from './audit/audit-service'
import { AuthService } from './auth/auth-service'
import { runDailyBackup } from './db/backup'
import { migrate, openDatabase, type DB } from './db/database'
import { MIGRATIONS } from './db/migrations'
import { registerIpc } from './ipc/handlers'
import { createIpcRegistry } from './ipc/registry'
import { createFileLogger, type Logger } from './logger'
import { supportsMica } from './platform'
import { hardenApp } from './security'
import { SettingsService } from './settings/settings-service'
import { isTrustedSender, type TrustedOrigins } from './trusted'
import { applyWindowLook, createMainWindow } from './window'

const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000
const micaSupported = supportsMica(process.platform, release())
let mainWindow: BrowserWindow | null = null

app.setAppUserModelId('mg.dedeservices.mikrodede')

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

function openData(dataDir: string, logger: Logger): DB | null {
  try {
    mkdirSync(join(dataDir, 'data'), { recursive: true })
    const db = openDatabase(join(dataDir, 'data', 'mikrodede.db'))
    migrate(db, MIGRATIONS)
    return db
  } catch (err) {
    logger.error('Ouverture de la base impossible', err)
    dialog.showErrorBox(
      'MikroDede',
      "La base de données n'a pas pu être ouverte. Détails dans le journal :\n" + join(dataDir, 'logs', 'mikrodede.log')
    )
    return null
  }
}

function start(): void {
  const dataDir = app.getPath('userData')
  const logger = createFileLogger(join(dataDir, 'logs'))
  process.on('uncaughtException', (err) => logger.error('Exception non gérée', err))
  process.on('unhandledRejection', (err) => logger.error('Promesse rejetée non gérée', err))

  const db = openData(dataDir, logger)
  if (!db) {
    app.quit()
    return
  }
  app.on('will-quit', () => db.close())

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

  const settings = new SettingsService(db)
  const audit = new AuditService(db)
  const auth = new AuthService(db, audit)
  let micaActive = settings.get().mica && micaSupported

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
    auth
  })

  // Verrouillage : prévenir l'interface ; verrouiller aussi avec la session Windows et la mise en veille.
  auth.on('locked', (state) => mainWindow?.webContents.send(EVENTS.authLocked, state))
  powerMonitor.on('lock-screen', () => auth.lock())
  powerMonitor.on('suspend', () => auth.lock())

  mainWindow = createMainWindow({
    micaActive,
    dark: nativeTheme.shouldUseDarkColors,
    preloadPath: join(__dirname, '../preload/index.js'),
    devUrl,
    indexHtml
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })
  nativeTheme.on('updated', () => {
    if (mainWindow) applyWindowLook(mainWindow, nativeTheme.shouldUseDarkColors, micaActive)
  })
}

app.on('window-all-closed', () => app.quit())
