import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'

// Fenêtre minimale provisoire (tâche 1) ; remplacée par createMainWindow en tâche 2.
function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) void win.loadURL(devUrl)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
}

void app.whenReady().then(createWindow)
app.on('window-all-closed', () => app.quit())
