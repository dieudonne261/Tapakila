// Après l'empaquetage : refuse un installateur qui contiendrait un fichier à ne pas distribuer.
const { listPackage } = require('@electron/asar')
const { existsSync, rmSync } = require('node:fs')
const { join } = require('node:path')

/** Aptos (police Microsoft), bases, journaux, réglages privés, tests. */
const FORBIDDEN = /aptos[^\\/]*\.ttf|\.(db|db-wal|db-shm|log|env)$|\.superpowers|\.test\./i
const REQUIRED = [/out[\\/]main[\\/]index\.js$/, /google-sans.*\.woff2$/, /win32-x64\.node$/, /resources[\\/]icon\.ico$/, /resources[\\/]logo-dede-services\.png$/]

exports.default = async function check(context) {
  // Page de démonstration d'Electron, recopiée avec `electronDist`.
  rmSync(join(context.appOutDir, 'resources', 'default_app.asar'), { force: true })
  for (const name of ['licences.txt', 'conditions-utilisation.txt']) {
    if (!existsSync(join(context.appOutDir, 'resources', name))) throw new Error(`Fichier absent du paquet : ${name}`)
  }
  const files = listPackage(join(context.appOutDir, 'resources', 'app.asar'), { isPack: false })
  const bad = files.filter((f) => FORBIDDEN.test(f))
  if (bad.length > 0) throw new Error(`À ne pas distribuer : ${bad.join(', ')}`)
  for (const wanted of REQUIRED) if (!files.some((f) => wanted.test(f))) throw new Error(`Fichier absent du paquet : ${wanted}`)
}
