// Fabrique docs/guide/Guide-Tapakila.pdf à partir du texte et des captures : npm run guide
const { app, BrowserWindow } = require('electron')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join, resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { version } = require('../../package.json')

const ROOT = resolve(__dirname, '../..')
const OUT = join(ROOT, 'docs/guide/Guide-Tapakila.pdf')
app.setPath('userData', join(ROOT, 'dist', 'guide'))
void app.whenReady().then(async () => {
  try {
    const { document_ } = await import(pathToFileURL(join(__dirname, 'mise-en-page.mjs')).href)
    const { pages } = await import(pathToFileURL(join(__dirname, 'contenu.mjs')).href)
    const html = join(ROOT, 'dist', 'guide.html')
    mkdirSync(join(ROOT, 'dist'), { recursive: true })
    writeFileSync(html, document_(pages(version), { titre: `Guide d’utilisation de Tapakila ${version}`, version }))

    const win = new BrowserWindow({ show: false, width: 900, height: 1200, webPreferences: { sandbox: true } })
    win.webContents.on('console-message', (e) => e.level === 'error' && console.error('Page :', e.message))
    await win.loadFile(html)
    await win.webContents.executeJavaScript('Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]).then(() => 1)')
    const checks = await win.webContents.executeJavaScript('window.controle()')
    const bad = checks.filter((c) => c.libre < 0 || c.trop_large > 0)
    console.log(checks.map((c) => `${c.page}:${c.libre}`).join('  '))
    if (bad.length > 0) console.error('DÉBORDE :', JSON.stringify(bad))
    const pdf = await win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true, generateTaggedPDF: true, generateDocumentOutline: true })
    writeFileSync(OUT, pdf)
    console.log(`${OUT} : ${(pdf.length / 1048576).toFixed(1)} Mo`)
    app.exit(bad.length > 0 ? 1 : 0)
  } catch (err) {
    console.error(err)
    app.exit(1)
  }
})
