// Captures du guide. Dans un terminal : npx tsx scripts/guide/routeurs.ts
// Dans un autre : node scripts/guide/captures.mjs <dossier> donnees, puis : node scripts/guide/captures.mjs <dossier> vues [groupe…]
// Pilote la version empaquetée (npm run dist) avec des données inventées, et note la place de chaque repère.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import paquet from '../../package.json' with { type: 'json' }

const [, , folder, phase, ...only] = process.argv
if (!folder || !['donnees', 'vues'].includes(phase)) throw new Error('Usage : captures.mjs <dossier> donnees | vues [groupe…]')
const DATA = resolve(folder)
if (phase === 'donnees' && existsSync(DATA)) throw new Error('Ce dossier existe déjà.')
const STATE = join(DATA, 'guide.json')
const DB = join(DATA, 'data', 'tapakila.db')
const APP = resolve('dist/win-unpacked/Tapakila.exe')
const OUT = resolve('docs/guide/captures')
const PORT = 9444
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(OUT, { recursive: true })
const meta = existsSync(join(OUT, 'captures.json')) ? JSON.parse(readFileSync(join(OUT, 'captures.json'), 'utf8')) : {}
const PASSWORD = phase === 'vues' ? JSON.parse(readFileSync(STATE, 'utf8')).password : 'Guide-' + Math.random().toString(36).slice(2, 12)

/** Ouvre Tapakila et s'y relie. */
async function open() {
  const app = spawn(APP, [`--user-data-dir=${DATA}`, `--remote-debugging-port=${PORT}`], { stdio: 'ignore' })
  process.once('exit', () => app.kill())
  const ended = new Promise((ok) => app.once('exit', ok))
  let page
  for (let i = 0; i < 80 && !page; i++) {
    await sleep(400)
    const list = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => [])
    page = list.find((t) => t.type === 'page' && t.url.includes('index.html'))
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((ok) => (ws.onopen = ok))
  let id = 0
  const waiting = new Map()
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    if (m.id) waiting.get(m.id)?.(m)
  }
  const send = (method, params = {}) => new Promise((ok) => { waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })) })
  const js = async (code) => {
    const { result } = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'erreur dans la page')
    return result.result.value
  }
  // Le film du logo, puis le formulaire qui se met en place.
  await sleep(3500)
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await send('Page.setBypassCSP', { enabled: true })
  const quit = async () => {
    void js('void window.mikro.app.quit()')
    await ended
    ws.close()
  }
  return { send, js, quit }
}

// Une vue peut être reprise seule : la base repart de l'état préparé.
if (phase === 'vues') copyFileSync(DB + '.pret', DB)
let ui = await open()
/** Appel de l'API de l'interface ; s'arrête à la première erreur. */
const api = async (path, input) => {
  const res = await ui.js(`window.mikro.${path}(${input === undefined ? '' : JSON.stringify(input)})`)
  if (!res.ok) throw new Error(`${path} : ${res.code} ${res.detail ?? ''}`)
  return res.value
}
const size = (w, h) => ui.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false })
const HELPERS = `
  window.$text = (el) => (el.getAttribute('aria-label') || el.textContent).trim()
  window.$scope = () => [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].at(-1) ?? document
  window.$seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  window.$btn = (name, n = 0) => [...$scope().querySelectorAll('button,[role=tab],[role=menuitem],[role=option],[role=radio]')].filter((b) => $text(b) === name && $seen(b))[n]
  window.$label = (start) => [...document.querySelectorAll('button')].find((b) => $text(b).startsWith(start) && $seen(b))
  window.$tab = (name) => [...document.querySelectorAll('[role=tab]')].find((b) => b.textContent.startsWith(name))
  window.$has = (name, tag = '*') => [...$scope().querySelectorAll(tag)].filter((e) => $seen(e) && e.textContent.trim().startsWith(name)).sort((a, b) => a.textContent.length - b.textContent.length)[0]
  window.$field = (label) => { const l = [...$scope().querySelectorAll('label')].find((l) => l.textContent.startsWith(label)); const f = l && document.getElementById(l.htmlFor); return f?.closest('.fui-Input,.fui-Dropdown,.fui-Combobox,.fui-Textarea,.fui-Switch,.fui-Checkbox') ?? f }
  window.$row = (text) => [...document.querySelectorAll('[role=row],tr')].find((r) => r.textContent.includes(text))
`
const ready = () => ui.js(`(() => { ${HELPERS}
  if (!document.getElementById('guide-style')) { const s = document.createElement('style'); s.id = 'guide-style'
    s.textContent = '.fui-Toast,[data-toaster-id]{display:none!important} main::-webkit-scrollbar{display:none} *{caret-color:transparent!important;animation-duration:1ms!important;transition-duration:1ms!important}'; document.head.append(s) } })()`)
const click = async (target, wait = 700) => {
  await ready()
  const box = await ui.js(`(() => { const e = ${/^(\$|document)/.test(target) ? target : `$btn(${JSON.stringify(target)})`}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
  if (!box) throw new Error(`Introuvable : ${target}`)
  for (const type of ['mousePressed', 'mouseReleased']) await ui.send('Input.dispatchMouseEvent', { type, x: box[0], y: box[1], button: 'left', clickCount: 1 })
  await sleep(wait)
  await ui.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 })
}
const fill = async (label, value) => {
  await ready()
  const found = await ui.js(`(() => { const f = $field(${JSON.stringify(label)}); const i = f && (f.matches('input,textarea') ? f : f.querySelector('input,textarea')); if (!i) return false; i.focus(); i.select(); return true })()`)
  if (!found) throw new Error(`Champ introuvable : ${label}`)
  await ui.send('Input.insertText', { text: value })
  await sleep(120)
}
const choose = async (label, option) => {
  await click(`$field(${JSON.stringify(label)}).querySelector('button') ?? $field(${JSON.stringify(label)})`, 400)
  await click(`[...document.querySelectorAll('[role=option]')].find((o) => o.textContent.startsWith(${JSON.stringify(option)}))`.replace(/^/, '$seen && '), 300)
}
const escape = async () => {
  for (let i = 0; i < 4 && (await ui.js(`!!document.querySelector('[role=dialog],[role=alertdialog]')`)); i++) {
    for (const type of ['keyDown', 'keyUp']) await ui.send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    await sleep(400)
    await ready()
    if (i > 0) await ui.js(`($btn('Annuler') ?? $btn('Fermer'))?.click()`)
    await sleep(400)
  }
}
const go = async (page, wait = 1300) => {
  await size(1280, 800)
  await click(`[...document.querySelectorAll('nav button')].find((b) => $text(b) === ${JSON.stringify(page)})`.replace(/^/, '$seen && '), wait)
}

/**
 * Prend une capture. `clip` : 'fenetre', 'panneau', 'dialogue' ou une expression donnant un élément.
 * `marks` : éléments à repérer, dans l'ordre de la légende ; 'g' à gauche, 'd' à droite, 'h' en haut.
 */
async function shot(name, { clip = 'panneau', marks = [], height = 800, width = 1280, from, to, pad = 0 } = {}) {
  await size(width, height)
  await sleep(500)
  await ready()
  const info = await ui.js(`(() => {
    // Adresses des routeurs d'exemple, écrites comme sur un vrai réseau.
    const names = [['127.0.0.1:8731', '192.168.88.1:8728'], ['127.0.0.1:8732', '192.168.88.2:8728']]
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) for (const [a, b] of names) if (w.currentNode.data.includes(a)) w.currentNode.data = w.currentNode.data.replaceAll(a, b)
    const box = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height })
    const main = document.querySelector('main')
    let c
    const kind = ${JSON.stringify(clip)}
    if (kind === 'fenetre') c = { x: 0, y: 0, w: innerWidth, h: innerHeight }
    else if (kind === 'dialogue') c = box($scope().getBoundingClientRect())
    else if (kind === 'panneau') {
      c = box(main.getBoundingClientRect())
      const body = main.querySelector('h1').closest('div').parentElement.parentElement.lastElementChild
      const bottom = Math.max(...[...body.children].map((e) => e.getBoundingClientRect().bottom))
      c.h = Math.min(c.h, bottom + 30 - c.y)
      const from = ${from ?? 'null'}, to = ${to ?? 'null'}
      if (from) { const top = from.getBoundingClientRect().top - 12; c.h -= top - c.y; c.y = top }
      if (to) c.h = to.getBoundingClientRect().bottom + 13 - c.y
    } else c = box((${typeof clip === 'string' && clip.startsWith('$') ? clip : 'main'}).getBoundingClientRect())
    // Formulaires sans cadre : un peu d'air autour.
    c = { x: c.x - ${pad}, y: c.y - ${pad}, w: c.w + 2 * ${pad}, h: c.h + 2 * ${pad} }
    const marks = [${marks.map(([code, side = 'g']) => `[() => ${code}, '${side}']`).join(',')}].map(([find, side], i) => {
      const e = find(); if (!e) throw new Error('Repère ' + (i + 1) + ' introuvable')
      // Un texte est mesuré à ses lettres, pas à sa cellule : le repère se pose juste à côté.
      let r = e.getBoundingClientRect()
      if (!e.matches('button,input,textarea,[role=tab],[class*=fui-Input],[class*=fui-Dropdown],[class*=fui-SearchBox],[class*=fui-Combobox],[class*=fui-Textarea],section,[role=row]')) {
        const range = document.createRange(); range.selectNodeContents(e); r = range.getBoundingClientRect()
      }
      const x = side === 'd' ? r.right : side === 'h' || side === 'b' ? r.left + Math.min(r.width / 2, 60) : r.left
      const y = side === 'h' ? r.top : side === 'b' ? r.bottom : r.top + r.height / 2
      return [(x - c.x) / c.w, (y - c.y) / c.h, side]
    })
    return { c, marks }
  })()`)
  const { c } = info
  const { result } = await ui.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: { x: c.x, y: c.y, width: c.w, height: c.h, scale: 1 } })
  writeFileSync(join(OUT, `${name}.jpg`), Buffer.from(result.data, 'base64'))
  meta[name] = { w: Math.round(c.w), h: Math.round(c.h), marks: info.marks.map(([x, y, side]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000, side]) }
  writeFileSync(join(OUT, 'captures.json'), JSON.stringify(meta, null, 1) + '\n')
  console.log('✓', name, `${meta[name].w}×${meta[name].h}`)
}

const today = new Date()
const at = (offset, h, m, s = 0) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, h, m, s)

// ---------------------------------------------------------------- compte et données
if (phase === 'donnees') {
await ui.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
await size(1280, 800)
await ready()
await shot('creation', { clip: `$has('Créer le compte gérant', 'form') ?? $btn('Créer le compte').closest('form')`, pad: 28, marks: [[`$field('Nom du gérant')`], [`$field('Mot de passe')`], [`$btn('Créer le compte')`], [`$btn("Importer mes données d'un autre PC")`]] })
await api('auth.setup', { managerName: 'Soa', password: PASSWORD })
await ui.js('location.reload()')
await sleep(2500)
await fill('Nom du commerce', 'Cyber Soa'); await fill('Devise', 'Ar')
await click(`$has('Votre commerce', 'h1')`, 300)
await shot('commerce', { clip: `$btn('Commencer').closest('form')`, pad: 28, marks: [[`$field('Nom du commerce')`], [`$field('Devise')`], [`$btn('Choisir une image')`], [`$btn('Commencer')`]] })
// `seenVersion` : la fenêtre de bienvenue ne doit pas couvrir les captures.
await api('settings.set', { seenVersion: paquet.version, businessName: 'Cyber Soa', currency: 'Ar', theme: 'light', mica: false, ticketContact: 'Rue du Port, 034 00 000 00' })
const router = { host: '127.0.0.1', useTls: false, username: 'tapakila', password: '', hotspotName: '', currency: 'Ar' }
await api('routers.create', { ...router, name: 'Cyber centre', port: 8731 })
await api('routers.create', { ...router, name: 'Zone plage', port: 8732 })
await sleep(2500)
for (const routerId of [1, 2]) {
  await api('routers.setTicketInfo', { id: routerId, wifiName: 'Soa WiFi', loginAddress: 'soa.net' })
  for (const [name, rateLimit, price, validity] of [['1-Heure', '1M/2M', 500, '1h'], ['3-Heures', '1M/2M', 1000, '3h'], ['1-Jour', '1M/3M', 2000, '1d'], ['7-Jours', '2M/4M', 10000, '7d']])
    await api('profiles.create', { routerId, profile: { name, rateLimit, sharedUsers: 1, expire: 'remove-record', validity, price, lockMac: false } })
}
const lot = { routerId: 1, mode: 'code', kind: 'mixed', length: 6, prefix: '', timeLimit: '', dataLimit: null }
for (const [profile, quantity, note] of [['7-Jours', 20, 'Reserve Noel'], ['1-Jour', 36, 'Semaine 52'], ['3-Heures', 54, 'Semaine 52'], ['1-Heure', 90, 'Semaine 52']]) {
  await api('tickets.create', { ...lot, profile, quantity, note })
  await sleep(1800)
}
const ppp = { routerId: 1, id: null }
await api('pppoe.saveProfile', { ...ppp, profile: { name: 'Maison-5M', rateLimit: '1M/5M', localAddress: '10.20.0.1', remoteAddress: 'abonnes' } })
await api('pppoe.saveProfile', { ...ppp, profile: { name: 'Bureau-10M', rateLimit: '5M/10M', localAddress: '10.20.0.1', remoteAddress: 'abonnes' } })
const day = (n) => { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + n, 12); return d.toISOString().slice(0, 10) }
const months = (n) => { const d = new Date(today.getFullYear(), today.getMonth() + n, 20, 12); return d.toISOString().slice(0, 10) }
for (const [name, profile, phone, monthly, dueOn] of [
  ['rakoto.jean', 'Maison-5M', '034 00 111 22', 60000, day(-4)], ['hanitra', 'Maison-5M', '032 00 333 44', 60000, day(2)],
  ['soa.zara', 'Maison-5M', '033 00 555 66', 60000, months(-2)], ['hotel.vanille', 'Bureau-10M', '034 00 777 88', 120000, day(18)], ['naivo.r', 'Maison-5M', '', 60000, day(-31)]
]) await api('pppoe.create', { routerId: 1, name, password: 'exemple-guide', profile, address: '', tracking: { phone, monthly, dueOn } })
const list = (await api('pppoe.subscribers', { routerId: 1 })).subscribers
const soa = list.find((s) => s.name === 'soa.zara').tracking.id
for (const n of [-1, 0, 1]) await api('pppoe.pay', { subscriberId: soa, months: 1, amount: 60000, dueOn: months(n) })
const naivo = list.find((s) => s.name === 'naivo.r')
await api('pppoe.setEnabled', { routerId: 1, id: naivo.id, name: 'naivo.r', enabled: false })
await sleep(3000)
await ui.quit()
writeFileSync(STATE, JSON.stringify({ password: PASSWORD }))

// Un mois de caisses et des dates étalées : l'application n'écrit que l'heure du moment.
const db = new DatabaseSync(join(DATA, 'data', 'tapakila.db'))
db.exec("update routers set created_at = '2026-01-01T00:00:00.000Z'")
const sales = db.prepare('select * from sales order by sold_at, id').all()
db.exec('begin; delete from sales')
const insert = db.prepare(`insert into sales(${Object.keys(sales[0]).join(',')}) values (${Object.keys(sales[0]).map(() => '?').join(',')})`)
sales.forEach((s, i) => insert.run(...Object.values({ ...s, id: i + 1 })))
const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19)
const lots = db.prepare('select id from ticket_batches order by id').all()
lots.forEach(({ id }, i) => db.prepare('update ticket_batches set created_at = ?, printed_at = ? where id = ?').run(at([-6, -3, -3, 0][i], 8, 12 + i * 7).toISOString(), i === 3 ? null : at([-6, -3, -3][i], 8, 31 + i * 7).toISOString(), id))
const gaps = { 3: [-500, 'Erreur de monnaie sur un ticket 1-Heure'], 9: [-1000, 'Billet abîmé rendu au client'], 14: [200, 'Pièces en trop, non expliquées'], 19: [-500, 'Ticket offert, non noté'] }
let last = sales.findLastIndex((s) => s.sold_at < local(at(1 - today.getDate(), 7, 40))) + 1
const session = db.prepare(`insert into cash_sessions(opened_at, opening_float, carried, after_sale_id, last_sale_id, closed_at, sales_count, sales_amount,
  late_count, late_amount, entries, exits, unused, expected, counted, comment) values (?,?,?,?,?,?,?,?,0,0,?,?,?,?,?,?)`)
const movement = db.prepare('insert into cash_movements(session_id, at, kind, amount, reason) values (?,?,?,?,?)')
let carried = 0
for (let n = 1; n < today.getDate(); n++) {
  const off = n - today.getDate()
  if (at(off, 12, 0).getDay() === 0) continue
  const closed = at(off, 19, 4 + (n * 7) % 20)
  const upTo = sales.findLastIndex((s) => s.sold_at < local(closed)) + 1
  const mine = sales.slice(last, upTo)
  const amount = mine.reduce((sum, s) => sum + s.price, 0)
  const paid = n === 20 || (n === 19 && at(20 - today.getDate(), 12, 0).getDay() === 0) ? 60000 : 0
  const copies = 2000 + ((n * 700) % 4100 - (n * 700) % 100)
  const out = n % 5 === 0 ? 12000 : 0
  const unused = n % 4 === 1 ? 1500 : 0
  const expected = 20000 + amount + copies + paid - out + unused - carried
  const [gap, comment] = gaps[n] ?? [0, '']
  const { lastInsertRowid: id } = session.run(at(off, 7, 38 + (n % 9)).toISOString(), 20000, carried, last, upTo, closed.toISOString(), mine.length, amount, copies + paid, out, unused, expected, expected + gap, comment)
  movement.run(id, at(off, 15, 20).toISOString(), 'in', copies, 'Photocopies')
  if (out) movement.run(id, at(off, 11, 5).toISOString(), 'out', out, 'Papier A4')
  if (paid) {
    const { lastInsertRowid: m } = movement.run(id, at(off, 10, 12).toISOString(), 'in', paid, 'Abonnement soa.zara, 1 mois')
    db.prepare('update subscriber_payments set cash_movement_id = ?, paid_at = ? where id = (select max(id) from subscriber_payments)').run(m, at(off, 10, 12).toISOString())
  }
  last = upTo
  carried = unused
}
const first = db.prepare('select id from subscriber_payments order by id limit 2').all()
first.forEach(({ id }, i) => db.prepare('update subscriber_payments set paid_at = ? where id = ?').run(new Date(today.getFullYear(), today.getMonth() - 2 + i, 19 + i * 2, 9, 41).toISOString(), id))
db.exec('commit; pragma wal_checkpoint(truncate)')
db.close()
copyFileSync(DB, DB + '.pret')
console.log('Données prêtes')
process.exit(0)
}

// ---------------------------------------------------------------- écrans
await size(1280, 800)
await ready()
await shot('connexion', { clip: `$btn('Se connecter').closest('form')`, pad: 28, marks: [[`$scope().querySelector('input[type=password]').closest('.fui-Input')`]] })
await api('auth.login', { password: PASSWORD })
await ui.js('location.reload()')
await sleep(3500)
await api('update.check').catch(() => undefined)
const want = (group) => only.length === 0 || only.includes(group)
if (want('accueil')) {
await go('Tableau de bord', 2500)
await shot('fenetre', { clip: 'fenetre', height: 760, marks: [
  [`$has('Activité', 'nav *') ?? document.querySelector('nav')`], [`document.querySelector('header [role=combobox], [aria-label=Routeur]') ?? $has('Cyber centre', 'button')`],
  [`$has('il y a')`, 'd'], [`$label('Visite guidée')`], [`$label('Verrouiller')`, 'd'], [`document.querySelector('main h1')`], [`[...document.querySelectorAll('nav button')].find((b) => $text(b) === 'Réglages')`]] })
await shot('tableau-de-bord', { marks: [[`$has('Clients connectés')`], [`$has('Alertes')`], [`$has('Abonnés en retard')`], [`$has('Processeur')`], [`[...document.querySelectorAll('main button')].find((b) => b.textContent.trim() === 'Connectés')`]] })

}
if (want('reglages')) {
await go('Réglages')
await shot('reglages', { marks: [[`$has('Commerce', 'main button')`], [`$has('Routeurs', 'main button')`], [`$has('Tickets imprimés', 'main button')`], [`$has('Apparence', 'main button')`], [`$has('Compte', 'main button')`], [`$has('Données', 'main button')`], [`$has('Tapakila 0', 'main section')`]] })
await click(`$has('Routeurs', 'main button')`)
await shot('routeurs', { marks: [[`$btn('Ajouter un routeur')`], [`$row('Cyber centre')`]] })
await click('Ajouter un routeur')
await fill('Nom', 'Zone port'); await fill('Adresse IP', '127.0.0.1'); await fill('Port API', '8731'); await fill('Utilisateur', 'tapakila')
await click('Tester la connexion', 1500)
await ui.js(`(() => { const set = (l, v) => { const i = $field(l); (i.querySelector?.('input') ?? i).value = v }; set('Adresse IP', '192.168.88.3'); set('Port API', '8728'); set('Mot de passe', '••••••••••••') })()`)
await ui.js(`(() => { const i = $field('Mot de passe'); (i.querySelector?.('input') ?? i).value = 'motdepasse12' })()`)
await shot('routeur-ajout', { clip: 'dialogue', marks: [[`$field('Nom')`], [`$field('Adresse IP')`], [`$field('Utilisateur')`], [`$field('Devise')`, 'd'], [`$btn('Tester la connexion')`], [`$btn('Enregistrer')`, 'd']] })
await escape()
await click(`document.querySelector('main nav button')`); await click(`$has('Tickets imprimés', 'main button')`)
await shot('reglages-tickets', { height: 900, marks: [[`$has('Contact').closest('section')`], [`$has('Réseau Wi-Fi').closest('section')`], [`$has('Adresse de connexion').closest('section')`]] })
await click(`document.querySelector('main nav button')`); await click(`$has('Apparence', 'main button')`)
await shot('apparence')
await click(`document.querySelector('main nav button')`); await click(`$has('Données', 'main button')`)
await shot('donnees', { marks: [[`$btn('Exporter')`], [`$btn('Importer')`], [`$btn('Réinitialiser')`]] })

}
if (want('profils')) {
await go('Profils', 1800)
await shot('profils', { marks: [[`$btn('Nouveau profil')`, 'd'], [`$row('1-Heure').querySelector('button:last-of-type')`, 'd'], [`$has('Supprimer, vente enregistrée')`]] })
await click('Nouveau profil')
await fill('Nom', 'Soiree'); await fill('Débit montant', '1M'); await fill('Débit descendant', '2M'); await fill('Prix', '1500'); await fill('Validité', '12')
await click(`$scope().querySelector('[aria-label=Unité]')`, 400); await click(`$seen && [...document.querySelectorAll('[role=option]')].find((o) => o.textContent === 'Heures')`, 300)
await shot('profil-nouveau', { clip: 'dialogue', height: 900, marks: [[`$field('Nom')`], [`$field('Débit montant')`], [`$field('Prix')`], [`$field('Appareils en même temps')`, 'd'], [`$field("À l'expiration")`], [`$has('Validité', 'label')`], [`$has('Réserver le ticket', 'label')`, 'd']] })
await escape()

}
if (want('tickets')) {
await go('Tickets', 1500)
await shot('tickets', { marks: [[`$btn('Générer des tickets')`], [`$btn('Annuler le lot')`, 'd']] })
await click('Générer des tickets', 1500)
await choose('Profil', '1-Heure'); await fill('Quantité', '90'); await fill('Commentaire', 'Semaine 1')
await shot('tickets-generer', { clip: 'dialogue', height: 900, marks: [[`$field('Profil')`], [`$field('Quantité')`, 'd'], [`$field('Type de code')`], [`$field('Connexion du client')`], [`$field('Commentaire')`, 'd'], [`$has('90 tickets')`], [`$btn('Générer')`, 'd']] })
await escape()
await click('Imprimer', 3500)
await shot('tickets-imprimer', { clip: 'dialogue', height: 900, marks: [[`$field('Modèle')`], [`$has('Tickets : ')`, 'd'], [`$btn('Enregistrer en PDF')`, 'b'], [`$btn('Imprimer…')`, 'd']] })
await escape()

}
if (want('connectes')) {
await go('Connectés', 1800)
await shot('connectes', { height: 1000, to: `document.querySelectorAll('main [role=row]')[9]`, marks: [[`$tab('Connectés')`], [`$scope().querySelector('main input[type=search], main .fui-SearchBox')`], [`$has('Temps restant')`], [`$btn('Réinitialiser')`, 'd']] })

}
if (want('ventes')) {
await go('Ventes', 1800)
await click(`$tab('Mois')`, 1200)
await shot('ventes', { height: 1000, to: `$has('Par jour').closest('section')`, marks: [[`$tab('Jour')`], [`$btn('Période précédente')`, 'h'], [`$has('Tous les routeurs')`], [`$has('Évolution')`], [`$has('Par jour')`]] })
await click(`$tab('Jour')`, 1200)
await shot('ventes-detail', { height: 1500, from: `$has('Par profil').closest('section')`, to: `[...document.querySelectorAll('main [role=row]')][8]`, marks: [[`$has('Par profil')`], [`$has('Par routeur')`], [`$btn('Exporter Excel')`], [`$btn('Exporter PDF')`, 'd'], [`$btn('Annuler la vente')`]] })

}
if (want('caisse')) {
await go('Caisse', 1500)
await shot('caisse-fermee', { height: 1000, to: `$btn('Ouvrir la caisse').closest('section')`, marks: [[`$field('Fond de caisse')`], [`$btn('Ouvrir la caisse')`], [`$btn('Routeurs de la caisse')`]] })
await fill('Fond de caisse', '20 000'); await click('Ouvrir la caisse', 900)
await api('cash.move', { kind: 'in', amount: 3500, reason: 'Photocopies' })
await api('cash.move', { kind: 'out', amount: 5000, reason: 'Papier A4' })
{
  const live = new DatabaseSync(join(DATA, 'data', 'tapakila.db'))
  live.exec('pragma busy_timeout = 5000')
  live.prepare('update cash_sessions set opened_at = ? where closed_at is null').run(at(0, 7, 42).toISOString())
  live.prepare("update cash_movements set at = ? where reason = 'Photocopies' and session_id = (select max(id) from cash_sessions)").run(at(0, 9, 15).toISOString())
  live.prepare("update cash_movements set at = ? where reason = 'Papier A4' and session_id = (select max(id) from cash_sessions)").run(at(0, 10, 50).toISOString())
  live.close()
}
await go('Ventes'); await go('Caisse', 1500)
await shot('caisse-ouverte', { height: 1000, to: `$has('Entrées et sorties', 'section')`, marks: [[`$has('Fond de caisse')`], [`$has('Ventes de tickets')`], [`$has('Attendu dans le tiroir')`], [`$btn('Entrée')`], [`$btn('Sortie')`, 'd'], [`$btn('Clôturer')`]] })
await click('Entrée')
await fill('Montant', '2 000'); await fill('Motif', 'Impression de CV')
await shot('caisse-entree', { clip: 'dialogue', marks: [[`$field('Montant')`], [`$field('Motif')`]] })
await escape()
await click('Routeurs de la caisse')
await shot('caisse-routeurs', { clip: 'dialogue' })
await escape()
await click('Clôturer', 2500)
const expected = (await api('cash.state')).session.expected
await fill('Argent compté', (expected + 1500 - 500).toLocaleString('fr-FR')); await fill('Tickets payés', '1 500'); await fill('Commentaire', 'Erreur de monnaie sur un ticket')
await shot('caisse-cloture', { clip: 'dialogue', height: 900, marks: [[`$field('Argent compté')`], [`$field('Tickets payés')`], [`$has('Écart')`], [`$field('Commentaire')`], [`$btn('Clôturer')`, 'd']] })
await escape()
await shot('caisse-historique', { height: 1500, from: `$has('Clôtures', 'h2')`, to: `[...document.querySelectorAll('main [role=grid]')].at(-1).querySelectorAll('[role=row]')[9]`, marks: [[`$btn('Mois précédent')`, 'h'], [`$has('Total des manques')`], [`$btn('Imprimer le mois')`], [`$btn('Imprimer')`]] })

}
if (want('reseau')) {
await go('Réseau', 1500)
await shot('reseau-acces', { marks: [[`$btn('Ajouter un accès')`], [`$has('Sans ticket')`], [`$has('Bloqué')`], [`$btn('Désactiver')`]] })
await click('Ajouter un accès', 900)
await ui.js(`document.querySelector('[role=dialog] input[value=bypassed]').click()`)
await fill('Appareil', 'A4:5E:60:31:1B:0C'); await fill('Nom', 'Television accueil')
await shot('reseau-ajout', { clip: 'dialogue', marks: [[`$field('Appareil')`], [`$has('Sans ticket')`, 'd'], [`$has("L'appareil navigue")`], [`$field('Nom')`]] })
await escape()
await click(`$tab('Adresses')`, 900)
await shot('reseau-adresses', { marks: [[`$has('Fixe')`, 'd'], [`$btn('Garder cette adresse')`], [`$btn('Rendre automatique')`]] })

}
if (want('pppoe')) {
if (!(await api('cash.state')).session) await api('cash.open', { float: 20000 })
await go('PPPoE', 1800)
await shot('pppoe-abonnes', { marks: [[`$btn('Nouvel abonné')`], [`$has('Tous les états')`], [`$has('Retard de')`], [`$btn('Encaisser')`], [`$btn("Plus d'options")`, 'd']] })
await click('Nouvel abonné', 900)
await fill('Nom de connexion', 'tiana.m'); await click('Générer', 200); await choose('Profil', 'Maison-5M'); await fill('Montant mensuel', '60 000'); await fill('Téléphone', '034 00 999 00')
await shot('pppoe-nouveau', { clip: 'dialogue', height: 900, marks: [[`$field('Nom de connexion')`], [`$btn('Générer')`], [`$field('Profil')`], [`$has('Suivre les paiements', 'label')`, 'd'], [`$field('Montant mensuel')`], [`$field('Prochaine échéance')`, 'd']] })
await escape()
await click(`$row('rakoto.jean').querySelector('button[aria-label=Encaisser]')`, 900)
await shot('pppoe-encaisser', { clip: 'dialogue', marks: [[`$field('Nombre de mois')`], [`$field('Montant reçu')`], [`$has('Nouvelle échéance')`], [`$has('Sera ajouté à la caisse')`]] })
await escape()
await click(`$row('soa.zara').querySelector('button[aria-label="Plus d\\'options"]')`, 500); await click(`[...document.querySelectorAll('[role=menuitem]')].find((m) => m.textContent === 'Paiements')`.replace(/^/, '$seen && '), 900)
await shot('pppoe-paiements', { clip: 'dialogue', marks: [[`$has('Caisse clôturée')`], [`$btn('Annuler')`, 'd']] })
await escape()
await click(`$tab('Profils')`, 900)
await shot('pppoe-profils', { marks: [[`$btn('Nouveau profil')`], [`$has('1M/5M')`]] })

}
if (want('sombre')) {
await api('settings.set', { theme: 'dark' }); await sleep(600)
await go('Tableau de bord', 1500)
await shot('sombre', { clip: 'fenetre', height: 760 })
await api('settings.set', { theme: 'light' }); await sleep(600)

}
if (want('trafic')) {
console.log('Trafic : cinq minutes de mesures…')
await go('Trafic', 1000)
for (let i = 0; i < 31; i++) { await sleep(10_000); await ui.js(`window.mikro.auth.activity()`) }
await shot('trafic', { height: 900, marks: [[`$has('Descendant')`, 'd'], [`$has('Montant')`, 'd'], [`$row('bridge-wifi')`]] })
}
await ui.quit()
console.log('Terminé')
process.exit(0)
