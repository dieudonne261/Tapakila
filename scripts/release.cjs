// Publie la version de package.json sur GitHub : npm run release
// Utilise la connexion de l'outil gh (gh auth login) : aucune clé n'est écrite dans le projet.
const { execFileSync, execSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { existsSync, readFileSync, writeFileSync } = require('node:fs')
const { basename } = require('node:path')
const { version } = require('../package.json')

const read = (file, ...args) => execFileSync(file, args, { encoding: 'utf8' }).trim()
const stop = (message) => {
  console.error(message)
  process.exit(1)
}
const tag = `v${version}`
const STAMP = 'dist/commit.txt'
const ATTEMPTS = 6

if (read('git', 'status', '--porcelain') !== '') stop('Des modifications ne sont pas commitées.')
read('git', 'fetch', '-q', 'origin', 'main')
const commit = read('git', 'rev-parse', 'HEAD')
if (commit !== read('git', 'rev-parse', 'origin/main')) stop("Ce commit n'est pas celui de main sur GitHub : poussez-le d'abord.")
const release = JSON.parse(read('gh', 'release', 'list', '--limit', '100', '--json', 'tagName,isDraft')).find((r) => r.tagName === tag)
if (release && !release.isDraft) stop(`La version ${version} est déjà publiée : augmentez « version » dans package.json.`)

const setup = `dist/Tapakila-Installation-${version}.exe`
const files = [setup, `${setup}.blockmap`, 'dist/latest.yml']
const digest = (file, algorithm, encoding) => createHash(algorithm).update(readFileSync(file)).digest(encoding)

/** Installateur déjà construit pour ce commit, laissé par un envoi coupé. */
function built() {
  if (!files.every(existsSync) || !existsSync(STAMP) || readFileSync(STAMP, 'utf8') !== commit) return false
  return readFileSync('dist/latest.yml', 'utf8').includes(digest(setup, 'sha512', 'base64'))
}

if (!built()) {
  execSync('npm run dist', { stdio: 'inherit' })
  writeFileSync(STAMP, commit)
  if (!built()) stop('dist/latest.yml ne correspond pas à cet installateur.')
}

// Brouillon d'abord : les PC ne voient la version qu'une fois tous les fichiers envoyés.
if (!release) {
  read('gh', 'release', 'create', tag, '--draft', '--target', commit, '--title', `Tapakila ${version}`, '--generate-notes')
}

/** Fichiers absents de GitHub, ou différents de ceux du PC. */
function missing() {
  const { assets } = JSON.parse(read('gh', 'release', 'view', tag, '--json', 'assets'))
  return files.filter((file) => !assets.some((a) => a.name === basename(file) && a.digest === `sha256:${digest(file, 'sha256', 'hex')}`))
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/** Coupure d'Internet : attendre son retour (deux heures au plus) au lieu d'épuiser les essais. */
function waitForGitHub() {
  for (let i = 0; i < 240; i++) {
    sleep(i === 0 ? 5000 : 30_000)
    try {
      execFileSync('gh', ['api', 'rate_limit'], { stdio: 'ignore' })
      return
    } catch {
      if (i === 0) console.log("Pas de connexion à GitHub : attente du retour d'Internet…")
    }
  }
}

// Connexion lente ou coupée : chaque fichier est repris. HTTP/1.1 tient mieux que HTTP/2 sur les longs envois.
const env = { ...process.env, GODEBUG: 'http2client=0' }
let left = files
for (let attempt = 1; attempt <= ATTEMPTS && left.length > 0; attempt++) {
  try {
    left = missing()
    for (const file of left) {
      console.log(`Envoi de ${basename(file)} (essai ${attempt} sur ${ATTEMPTS})`)
      execFileSync('gh', ['release', 'upload', tag, file, '--clobber'], { stdio: 'inherit', env })
    }
    left = missing()
  } catch (err) {
    console.error(`Envoi interrompu : ${err.message.split('\n')[0]}`)
    waitForGitHub()
  }
}
if (left.length > 0) stop('Envoi incomplet : la version reste un brouillon invisible. Relancez npm run release pour reprendre.')

execFileSync('gh', ['release', 'edit', tag, '--draft=false', '--latest'], { stdio: 'inherit' })
console.log(`Tapakila ${version} est publié.`)
