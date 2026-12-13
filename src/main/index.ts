import { app, BrowserWindow, nativeTheme } from 'electron'
import { release } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { supportsMica } from './platform'
import { hardenApp } from './security'
import { applyWindowLook, createMainWindow } from './window'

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

function start(): void {
  // L'URL de dev n'est jamais prise en compte dans la version installée.
  const devUrl = app.isPackaged ? null : (process.env['ELECTRON_RENDERER_URL'] ?? null)
  const indexHtml = join(__dirname, '../renderer/index.html')
  hardenApp({
    devOrigin: devUrl ? new URL(devUrl).origin : null,
    rendererFileUrl: pathToFileURL(indexHtml).href
  })

  const micaActive = micaSupported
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
