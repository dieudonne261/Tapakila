import { app, BrowserWindow } from 'electron'
import { TITLE_BAR_HEIGHT, windowColors } from '../shared/window-colors'
import { isFullScreenToggle } from './shortcuts'

export interface MainWindowOptions {
  micaActive: boolean
  dark: boolean
  preloadPath: string
  devUrl: string | null
  indexHtml: string
}

export function createMainWindow(opts: MainWindowOptions): BrowserWindow {
  const colors = windowColors(opts.dark, opts.micaActive)
  const win = new BrowserWindow({
    title: 'Tapakila',
    width: 1280,
    height: 760,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: colors.overlay,
      symbolColor: colors.symbol,
      height: TITLE_BAR_HEIGHT
    },
    backgroundMaterial: opts.micaActive ? 'mica' : 'none',
    backgroundColor: colors.background,
    webPreferences: {
      preload: opts.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
      devTools: !app.isPackaged
    }
  })
  win.once('ready-to-show', () => win.show())
  // F11 : plein écran, quel que soit l'écran ouvert (connexion comprise).
  win.webContents.on('before-input-event', (event, input) => {
    if (!isFullScreenToggle(input)) return
    event.preventDefault()
    win.setFullScreen(!win.isFullScreen())
  })
  if (opts.devUrl) void win.loadURL(opts.devUrl)
  else void win.loadFile(opts.indexHtml)
  return win
}

/** Met la barre de titre et le fond au thème (clair/sombre) et à l'état de Mica. */
export function applyWindowLook(win: BrowserWindow, dark: boolean, micaActive: boolean): void {
  const colors = windowColors(dark, micaActive)
  win.setTitleBarOverlay({
    color: colors.overlay,
    symbolColor: colors.symbol,
    height: TITLE_BAR_HEIGHT
  })
  if (process.platform === 'win32') win.setBackgroundMaterial(micaActive ? 'mica' : 'none')
  win.setBackgroundColor(colors.background)
}
