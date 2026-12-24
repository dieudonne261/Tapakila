// Publie la version de package.json sur GitHub : npm run release
// Utilise la connexion de l'outil gh (gh auth login) : aucune clé n'est écrite dans le projet.
const { execFileSync, execSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { version } = require('../package.json')

const read = (file, ...args) => execFileSync(file, args, { encoding: 'utf8' }).trim()
const stop = (message) => {
  console.error(message)
  process.exit(1)
}
const tag = `v${version}`

if (read('git', 'status', '--porcelain') !== '') stop('Des modifications ne sont pas commitées.')
read('git', 'fetch', '-q', 'origin', 'main')
const commit = read('git', 'rev-parse', 'HEAD')
if (commit !== read('git', 'rev-parse', 'origin/main')) stop("Ce commit n'est pas celui de main sur GitHub : poussez-le d'abord.")
const published = JSON.parse(read('gh', 'release', 'list', '--limit', '100', '--json', 'tagName'))
if (published.some((r) => r.tagName === tag)) stop(`La version ${version} est déjà publiée : augmentez « version » dans package.json.`)

execSync('npm run dist', { stdio: 'inherit' })

const setup = `dist/Tapakila-Installation-${version}.exe`
if (!readFileSync('dist/latest.yml', 'utf8').includes(`version: ${version}\n`)) stop('dist/latest.yml ne correspond pas à cette version.')
// Brouillon d'abord : les PC ne voient la version qu'une fois tous les fichiers envoyés.
execFileSync(
  'gh',
  ['release', 'create', tag, setup, `${setup}.blockmap`, 'dist/latest.yml', '--draft', '--target', commit, '--title', `Tapakila ${version}`, '--generate-notes'],
  { stdio: 'inherit' }
)
execFileSync('gh', ['release', 'edit', tag, '--draft=false', '--latest'], { stdio: 'inherit' })
console.log(`Tapakila ${version} est publié.`)
