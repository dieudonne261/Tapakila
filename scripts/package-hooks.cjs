// Avant l'empaquetage : licences des bibliothèques livrées, réunies dans dist/licences.txt.
const { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } = require('node:fs')
const { dirname, join } = require('node:path')

const ROOT = join(__dirname, '..')
/** Bibliothèques livrées ; leurs dépendances sont suivies. */
const SHIPPED = [
  'react', 'react-dom', '@fluentui/react-components', '@fluentui/react-icons', '@fontsource-variable/google-sans',
  'better-sqlite3', 'electron-updater', 'zod'
]
/** Licences qui permettent la vente du logiciel. */
const ALLOWED = /^\(?(MIT|ISC|0BSD|BSD-[23]-Clause|Apache-2\.0|OFL-1\.1|CC0-1\.0|Unlicense|BlueOak-1\.0\.0|Python-2\.0)\b/

function find(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const path = join(dir, 'node_modules', name)
    if (existsSync(join(path, 'package.json'))) return path
    if (dir === dirname(dir)) return null
  }
}

exports.default = async function licences() {
  const seen = new Map()
  const queue = SHIPPED.map((name) => ({ name, from: ROOT }))
  while (queue.length > 0) {
    const { name, from } = queue.pop()
    const path = find(name, from)
    if (!path || seen.has(path)) continue
    const pkg = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'))
    if (!ALLOWED.test(pkg.license ?? '')) throw new Error(`Licence à vérifier : ${name} (${pkg.license})`)
    const file = readdirSync(path).find((f) => /^licen[cs]e/i.test(f))
    const text = file ? readFileSync(join(path, file), 'utf8').trim() : `Licence ${pkg.license}`
    seen.set(path, `${pkg.name} ${pkg.version} (${pkg.license})\n\n${text}`)
    // Les types ne sont pas livrés.
    for (const dep of Object.keys(pkg.dependencies ?? {})) if (!dep.startsWith('@types/')) queue.push({ name: dep, from: path })
  }
  mkdirSync(join(ROOT, 'dist'), { recursive: true })
  const line = `\n\n${'-'.repeat(80)}\n\n`
  writeFileSync(join(ROOT, 'dist', 'licences.txt'), `Bibliothèques utilisées par Tapakila${line}${[...seen.values()].sort().join(line)}\n`)
}
