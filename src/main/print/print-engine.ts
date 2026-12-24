import { app, BrowserWindow, dialog, session } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AppError } from '../errors'
import type { PrintEngine } from './print-service'

const ORIGIN = 'tapakila-doc://doc'
const LOGO_URL = `${ORIGIN}/logo.png`
const READY_TIMEOUT_MS = 15_000

const latin1 = (pdf: Uint8Array): string => Buffer.from(pdf).toString('latin1')
const FILE_TYPES: Record<string, string> = { pdf: 'PDF', xlsx: 'Excel' }

const escapeHtml = (text: string): string => text.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)
const pageCount = (pdf: Uint8Array): number => (latin1(pdf).match(/\/Type\s*\/Page\b/g) ?? []).length

/**
 * PDF des planches par Chromium, dans des fenêtres cachées sans accès à l'application. Les documents passent par un
 * protocole en mémoire, propre à une session à part : aucun code de ticket n'est écrit dans un fichier temporaire.
 */
export function createPrintEngine(opts: { logo: () => Buffer | null; parent: () => BrowserWindow | null }): PrintEngine {
  const docs = new Map<string, { body: Uint8Array | string; type: string }>()
  const isolated = session.fromPartition('impression')
  isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  isolated.protocol.handle('tapakila-doc', (request) => {
    const { pathname } = new URL(request.url)
    if (pathname === '/logo.png') {
      const logo = opts.logo()
      if (!logo) return new Response('', { status: 404 })
      // Le logo peut changer d'une impression à l'autre.
      return new Response(new Uint8Array(logo), { headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } })
    }
    const doc = docs.get(pathname)
    if (!doc) return new Response('', { status: 404 })
    return new Response(typeof doc.body === 'string' ? doc.body : new Uint8Array(doc.body), { headers: { 'content-type': doc.type } })
  })

  let last = 0
  /** Charge un document dans une fenêtre cachée, fermée à la fin quoi qu'il arrive. */
  async function withDocument<T>(
    doc: { body: Uint8Array | string; type: string; extension: string },
    prefs: Electron.WebPreferences,
    use: (win: BrowserWindow) => Promise<T>
  ): Promise<T> {
    const path = `/${++last}.${doc.extension}`
    docs.set(path, doc)
    const win = new BrowserWindow({
      show: false,
      webPreferences: { session: isolated, sandbox: true, contextIsolation: true, nodeIntegration: false, ...prefs }
    })
    try {
      await win.loadURL(ORIGIN + path)
      return await use(win)
    } finally {
      docs.delete(path)
      if (!win.isDestroyed()) win.destroy()
    }
  }

  /** Le lecteur PDF annonce la fin du chargement trop tôt : une impression immédiate sortirait une page blanche. */
  async function waitForPages(win: BrowserWindow, pages: number): Promise<void> {
    const end = Date.now() + READY_TIMEOUT_MS
    while (Date.now() < end) {
      const ready = await win.webContents
        .printToPDF({ preferCSSPageSize: true })
        .then((pdf) => pageCount(pdf) === pages && win.webContents.mainFrame.framesInSubtree.length >= 3)
        .catch(() => false)
      if (ready) return
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    throw new AppError('PRINT_FAILED', 'document non prêt')
  }

  return {
    get logoUrl() {
      return opts.logo() ? LOGO_URL : null
    },

    toPdf: (html, { pages, footer }) =>
      withDocument({ body: html, type: 'text/html', extension: 'html' }, { javascript: false }, async (win) => {
        const pdf = await win.webContents.printToPDF({
          preferCSSPageSize: true,
          printBackground: true,
          ...(footer === undefined
            ? {}
            : {
                displayHeaderFooter: true,
                headerTemplate: '<span></span>',
                footerTemplate:
                  '<div style="width:100%;padding:0 14mm;display:flex;justify-content:space-between;font:8px Segoe UI">' +
                  `<span>${escapeHtml(footer)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`
              })
        })
        if (pages !== undefined && pageCount(pdf) !== pages) throw new AppError('PRINT_FAILED', 'nombre de pages inattendu')
        // Une image bloquée ne lève aucune erreur : mieux vaut refuser que d'imprimer des planches sans logo.
        if (html.includes(LOGO_URL) && !/\/Subtype\s*\/Image\b/.test(latin1(pdf))) throw new AppError('PRINT_FAILED', 'logo absent')
        return new Uint8Array(pdf)
      }),

    print: (pdf, pages) =>
      withDocument({ body: pdf, type: 'application/pdf', extension: 'pdf' }, { plugins: true }, async (win) => {
        await waitForPages(win, pages ?? pageCount(pdf))
        return new Promise<boolean>((resolve, reject) => {
          win.webContents.print({ silent: false, pageSize: 'A4' }, (success, reason) => {
            if (success) resolve(true)
            else if (/cancel/i.test(reason)) resolve(false)
            else reject(new AppError('PRINT_FAILED', reason))
          })
        })
      }),

    async save(data, fileName) {
      const extension = fileName.slice(fileName.lastIndexOf('.') + 1)
      const options = {
        defaultPath: join(app.getPath('documents'), fileName),
        filters: [{ name: FILE_TYPES[extension] ?? extension, extensions: [extension] }]
      }
      const parent = opts.parent()
      const { canceled, filePath } = await (parent
        ? dialog.showSaveDialog(parent, options)
        : dialog.showSaveDialog(options))
      if (canceled || !filePath) return false
      try {
        await writeFile(filePath, data)
      } catch (err) {
        // Fichier ouvert dans un autre logiciel, dossier protégé, disque plein.
        throw new AppError('PRINT_SAVE_FAILED', err instanceof Error ? ((err as NodeJS.ErrnoException).code ?? '') : '')
      }
      return true
    }
  }
}
