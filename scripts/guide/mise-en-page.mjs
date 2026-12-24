// Mise en page du guide : pages A4 fixes, à la marque Tapakila (noir et blanc, Google Sans).
// Idée directrice : le ticket. La couverture en est un, agrandi ; un onglet encoché au bord de la page repère le chapitre.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve(import.meta.dirname, '../..')
const url = (...path) => pathToFileURL(join(ROOT, ...path)).href
const CAPTURES = JSON.parse(readFileSync(join(ROOT, 'docs/guide/captures/captures.json'), 'utf8'))
const font = (file) => url('node_modules/@fontsource-variable/google-sans/files', file)

/** Tracé du logo, repris de l'interface pour ne jamais en diverger. */
const logoSource = readFileSync(join(ROOT, 'src/renderer/src/brand/tapakila-logo.ts'), 'utf8')
const joined = (text) => [...text.matchAll(/'([^']*)'/g)].map((m) => m[1]).join('')
const TICKET = joined(/const TICKET =([\s\S]*?)\n\n/.exec(logoSource)[1])
const WIFI = joined(/ {2}full:([\s\S]*?),\n/.exec(logoSource)[1])
export const logo = (height) =>
  `<svg class="logo" viewBox="20 40 216 176" style="height:${height}mm" aria-hidden="true"><path d="${TICKET}${WIFI}" fill-rule="evenodd"/></svg>`

// ------------------------------------------------------------------ blocs

/** Lien vers une section, avec son numéro de page calculé après la mise en page. */
export const ref = (id, text) => `<a href="#${id}">${text ? `${text}, ` : ''}page <span data-page="${id}"></span></a>`
export const section = (title, body, id) =>
  `<section class="section"${id ? ` id="${id}"` : ''}><h2>${title}</h2><div class="corps">${body}</div></section>`
export const etapes = (items) => `<ol class="etapes">${items.map((i) => `<li>${i}</li>`).join('')}</ol>`
export const liste = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`
export const note = (title, body) => `<aside class="note"><strong>${title}</strong><p>${body}</p></aside>`
/** Une commande tient sur une ligne : coupée, elle se collerait dans Winbox en plusieurs morceaux. */
export const code = (lines) => `<pre>${lines.join('\n')}</pre>`
export const tableau = (heads, rows, widths = []) =>
  `<table><thead><tr>${heads.map((h, i) => `<th${widths[i] ? ` style="width:${widths[i]}"` : ''}>${h}</th>`).join('')}</tr></thead>` +
  `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`

/** Distance entre un repère et l'élément qu'il montre, en mm : le texte de la capture reste lisible. */
const GAP = 3.1
const SHIFT = { g: [-GAP, 0], d: [GAP, 0], h: [0, -GAP], b: [0, GAP] }

/**
 * Capture avec ses repères. `forme` : 'large' (toute la page, légende dessous) ou 'cote' (légende à droite).
 * La légende suit l'ordre des repères de captures.mjs.
 */
export function figure(name, legende = [], { forme = 'large', largeur, marge = 0, alt = '' } = {}) {
  const shot = CAPTURES[name]
  if (!shot) throw new Error(`Capture absente : ${name}`)
  if (legende.length > 0 && legende.length !== shot.marks.length) {
    throw new Error(`${name} : ${shot.marks.length} repères, ${legende.length} légendes`)
  }
  const width = largeur ?? (forme === 'large' ? 170 : 104)
  const marks = (legende.length > 0 ? shot.marks : [])
    .map(([x, y, side], i) => {
      const [dx, dy] = SHIFT[side]
      return `<i class="repere" style="left:calc(${x * 100}% + ${dx}mm);top:calc(${y * 100}% + ${dy}mm)">${i + 1}</i>`
    })
    .join('')
  const image =
    `<div class="cadre"${marge ? ` style="padding:${marge}mm;background:var(--fond)"` : ''}><div class="vue" style="width:${width}mm;aspect-ratio:${shot.w}/${shot.h}">` +
    `<img src="${url('docs/guide/captures', `${name}.jpg`)}" alt="${alt || `Écran de Tapakila : ${name.replaceAll('-', ' ')}`}">${marks}</div></div>`
  // Sous une capture large, la légende se lit en deux colonnes, la première d'abord.
  const half = forme === 'large' ? Math.ceil(legende.length / 2) : legende.length
  const colonne = (items, start) => (items.length > 0 ? `<ol class="legende" style="counter-reset:repere ${start}">${items.map((l) => `<li>${l}</li>`).join('')}</ol>` : '')
  const text = legende.length > 0 ? `<div class="legendes">${colonne(legende.slice(0, half), 0)}${colonne(legende.slice(half), half)}</div>` : ''
  return `<figure class="${forme}">${image}${text}</figure>`
}

/** Tête de chapitre : titre, ce que le lecteur saura faire, ligne à détacher. */
export const chapitre = (id, title, intro) =>
  `<header class="chapitre" id="${id}"><h1>${title}</h1><p>${intro}</p></header>`

// ------------------------------------------------------------------ pages

const CSS = `
@font-face { font-family: Guide; font-weight: 400 700; src: url("${font('google-sans-latin-ext-wght-normal.woff2')}") format("woff2-variations");
  unicode-range: U+0100-02BA, U+1E00-1E9F, U+20A0-20AB, U+2C60-2C7F }
@font-face { font-family: Guide; font-weight: 400 700; src: url("${font('google-sans-latin-wght-normal.woff2')}") format("woff2-variations");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212 }
@page { size: 210mm 297mm; margin: 0 }
:root { --encre: #000; --texte: #1f1f1f; --second: #555; --filet: #c8c8c8; --fond: #f3f3f3 }
* { box-sizing: border-box }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact }
body { margin: 0; font: 400 10.5pt/15.6pt Guide, "Segoe UI", sans-serif; color: var(--texte); background: #fff }
.page { position: relative; width: 210mm; height: 297mm; overflow: hidden; break-after: page; background: #fff }
.page:last-child { break-after: auto }
.contenu { position: absolute; inset: 19mm 20mm 24mm; display: flex; flex-direction: column; gap: 8mm }
.pied { position: absolute; left: 20mm; right: 20mm; bottom: 11mm; display: flex; justify-content: space-between; font-size: 9pt; line-height: 12pt; color: var(--second) }
.pied b { color: var(--encre); font-weight: 600 }

/* Onglet du chapitre : bord droit, encoché comme un ticket. Il descend d'un cran à chaque chapitre. */
.onglet { position: absolute; right: 0; width: 11mm; height: 17mm; padding-left: 2.6mm; display: grid; place-items: center; background: var(--encre); color: #fff;
  font-weight: 700; font-size: 11pt; border-radius: 1.6mm 0 0 1.6mm }
.onglet::before { content: ''; position: absolute; left: -2.3mm; top: calc(50% - 2.3mm); width: 4.6mm; height: 4.6mm; border-radius: 50%; background: #fff }

h1, h2, h3, p, ul, ol, figure { margin: 0 }
a { color: inherit; text-decoration: none; font-weight: 600 }
strong, b { font-weight: 600; color: var(--encre) }

.chapitre { display: grid; grid-template-columns: 42mm 122mm; column-gap: 6mm; row-gap: 3mm; padding-bottom: 7mm; border-bottom: .35mm dashed var(--encre) }
.chapitre h1 { grid-column: 1 / -1; font-size: 34pt; line-height: 38pt; font-weight: 600; letter-spacing: -.02em; color: var(--encre) }
.chapitre p { grid-column: 2; font-size: 12.5pt; line-height: 18pt }

.section { display: grid; grid-template-columns: 42mm 122mm; column-gap: 6mm }
.section h2 { font-size: 13pt; line-height: 17pt; font-weight: 600; letter-spacing: -.005em; color: var(--encre); text-wrap: balance }
.corps { display: flex; flex-direction: column; gap: 3mm }
.corps ul { padding-left: 4mm; display: flex; flex-direction: column; gap: 1.2mm }
.corps li::marker { color: var(--second) }

.etapes { list-style: none; padding: 0; counter-reset: etape; display: flex; flex-direction: column; gap: 2.2mm }
.etapes li { counter-increment: etape; position: relative; padding-left: 9mm }
.etapes li::before { content: counter(etape); position: absolute; left: 0; top: 0; font-size: 15pt; line-height: 15pt; font-weight: 600; color: var(--encre) }

/* Encadré : le cadre du code d'un ticket imprimé. */
.note { border: .55mm solid var(--encre); border-radius: 1.2mm; padding: 3mm 4mm 3.4mm }
.note strong { display: block }

pre { margin: 0; padding: 3mm 4mm; background: var(--fond); border-radius: 1.2mm; font: 8.2pt/12.4pt Consolas, monospace; white-space: pre; color: var(--encre) }
code { font: 9pt Consolas, monospace; color: var(--encre); white-space: nowrap }

table { width: 100%; border-collapse: collapse; font-size: 9.9pt; line-height: 14pt }
th { text-align: left; font-weight: 600; color: var(--encre); padding: 0 3mm 1.6mm 0; border-bottom: .45mm solid var(--encre) }
td { vertical-align: top; padding: 1.9mm 3mm 1.9mm 0; border-bottom: .2mm solid var(--filet) }
th:last-child, td:last-child { padding-right: 0 }

figure.large { display: flex; flex-direction: column; gap: 4.5mm }
figure.cote { display: grid; grid-template-columns: auto 1fr; column-gap: 8mm; align-items: start }
/* Bord droit : assez de place pour un repère posé à cheval sur la capture. */
.cadre { width: max-content; border-radius: 2mm; outline: .25mm solid var(--filet); background: #fff }
.vue { position: relative }
.cadre img { display: block; width: 100%; height: 100%; border-radius: 2mm }
.repere, .legende li::before { display: grid; place-items: center; width: 5mm; height: 5mm; border-radius: 50%; background: var(--encre); color: #fff; font: 700 8pt/1 Guide, sans-serif; font-style: normal }
.repere { position: absolute; transform: translate(-50%, -50%); box-shadow: 0 0 0 .55mm #fff }
.legende { list-style: none; padding: 0; font-size: 9.7pt; line-height: 13.8pt }
.large .legendes { display: grid; grid-template-columns: 1fr 1fr; column-gap: 8mm }
.legende li { counter-increment: repere; position: relative; padding-left: 7.4mm; margin-bottom: 2mm }
.legende li::before { content: counter(repere); position: absolute; left: 0; top: -.15mm }

/* Couverture : un ticket Tapakila agrandi, au milieu de sa planche. */
.couverture { font-family: "Segoe UI", sans-serif; color: var(--encre) }
.couverture .coupe { position: absolute; background: none; border: 0 dashed var(--encre) }
.couverture .h1 { left: 0; right: 0; top: 30mm; border-top-width: .5mm } .couverture .h2 { left: 0; right: 0; bottom: 30mm; border-top-width: .5mm }
.couverture .v1 { top: 0; bottom: .6mm; left: 14mm; border-left-width: .5mm } .couverture .v2 { top: 0; bottom: .6mm; right: 14mm; border-left-width: .5mm }
.billet { position: absolute; inset: 30mm 14mm; padding: 11mm 11mm 9mm; display: flex; flex-direction: column }
.billet .tete { display: flex; align-items: center; gap: 5mm; padding-bottom: 6mm; border-bottom: 1.1mm solid var(--encre); font-family: Guide, sans-serif; font-size: 34pt; line-height: 1; font-weight: 600; letter-spacing: -.02em }
.billet .tete span:last-child { margin-left: auto; font-size: 13pt; font-weight: 400; letter-spacing: 0 }
.logo { display: block; fill: #000 }
.billet .boite { margin-top: 7mm; flex: 1; border: 1.7mm solid var(--encre); border-radius: 4mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; font-family: Guide, sans-serif }
.billet .boite p { font-size: 20pt; line-height: 26pt }
.billet .boite h1 { font: 700 78pt/84pt Consolas, monospace; letter-spacing: .06em; margin: 3mm 0 0 .06em }
.billet .prix { display: flex; justify-content: space-between; font: 600 25pt/1 Guide, sans-serif; margin: 9mm 0 6mm }
.billet .mode { font: 400 14pt/21pt Guide, sans-serif }
.billet .contact { margin-top: 7mm; padding-top: 5mm; border-top: .7mm dotted var(--encre); text-align: center; font: 400 12pt/1 Guide, sans-serif }

.sommaire { list-style: none; padding: 0; border-top: .45mm solid var(--encre) }
.sommaire li { border-bottom: .2mm solid var(--filet) }
.sommaire a { display: grid; grid-template-columns: 10mm 52mm 1fr 10mm; align-items: baseline; padding: 2.9mm 0; font-weight: 400 }
.sommaire b { font-size: 13pt } .sommaire span:nth-child(3) { color: var(--second); font-size: 9.5pt } .sommaire span:last-child { text-align: right; font-weight: 600; color: var(--encre) }

/* Fiche à découper et à coller près de la caisse. */
.fiche { border: .4mm dashed var(--encre); padding: 9mm 10mm; flex: 1; display: flex; flex-direction: column; gap: 8mm }
.fiche h1 { font-size: 27pt; line-height: 31pt; font-weight: 600; letter-spacing: -.02em; color: var(--encre) }
.fiche .moment { display: grid; grid-template-columns: 34mm 1fr; column-gap: 5mm; border-top: .45mm solid var(--encre); padding-top: 4mm }
.fiche h2 { font-size: 17pt; line-height: 20pt; font-weight: 600; color: var(--encre) }
.fiche .etapes { font-size: 11.5pt; line-height: 17pt; gap: 2.6mm }
.fiche .bas { margin-top: auto; display: flex; justify-content: space-between; align-items: center; font-size: 9pt; color: var(--second) }
.somme { font-size: 10.5pt } .somme td:last-child { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap } .somme tr:last-child td { font-weight: 700; color: var(--encre); border-top: .45mm solid var(--encre); border-bottom: 0; font-size: 12.5pt }
.remplir td:last-child { height: 10mm }
.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm }
.court { white-space: nowrap }
.lignes { flex: 1; background: linear-gradient(to top, var(--filet) .2mm, #0000 .2mm) 0 0 / 100% 9mm }
`

/** Dans la page : typographie française, numéros de page, contrôle des débordements. */
const SCRIPT = `
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
while (walker.nextNode()) {
  const n = walker.currentNode
  if (n.parentElement.closest('pre, code, script, style')) continue
  n.data = n.data.replace(/'/g, '\\u2019').replace(/ ›/g, '\\u00a0›').replace(/ ([:;!?»%])/g, '\\u00a0$1').replace(/« /g, '«\\u00a0')
    .replace(/(\\d) (?=\\d{3}(?!\\d))/g, '$1\\u00a0').replace(/(\\d) (Ar|Mo|Go|s|min|h|mm|minutes|secondes|jours|mois|tickets|pages)(?![\\wÀ-ÿ])/g, '$1\\u00a0$2')
}
// « Wi-Fi », « annulez-la » : pas de coupure au trait d'union, qui reste un vrai trait d'union pour la recherche dans le PDF.
const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
const hyphenated = []
while (words.nextNode()) if (/\\p{L}-\\p{L}/u.test(words.currentNode.data) && !words.currentNode.parentElement.closest('pre, code, script, style')) hyphenated.push(words.currentNode)
for (const n of hyphenated) {
  n.replaceWith(...n.data.split(/([^\\s]*\\p{L}-\\p{L}[^\\s]*)/u).map((part, i) => {
    if (i % 2 === 0) return part
    const span = document.createElement('span'); span.className = 'court'; span.textContent = part
    return span
  }))
}
for (const b of document.querySelectorAll('b, strong')) if (b.textContent.length < 16) b.classList.add('court')
const pages = [...document.querySelectorAll('.page')]
for (const el of document.querySelectorAll('[data-page]')) {
  const target = document.getElementById(el.dataset.page)
  if (!target) throw new Error('Renvoi sans cible : ' + el.dataset.page)
  el.textContent = pages.indexOf(target.closest('.page')) + 1
}
for (const el of document.querySelectorAll('[data-total]')) el.textContent = pages.length
window.controle = () => pages.flatMap((page, i) => {
  const box = page.querySelector('.contenu')
  if (!box) return []
  const bottom = Math.max(...[...box.children].map((c) => c.getBoundingClientRect().bottom))
  const free = (box.getBoundingClientRect().bottom - bottom) / 3.7795
  const wide = [...box.querySelectorAll('*')].filter((e) => !e.matches('.repere') && e.getBoundingClientRect().right > page.getBoundingClientRect().right - 40).length
  return [{ page: i + 1, libre: Math.round(free), trop_large: wide }]
})
`

/** `pages` : [{ chapitre: { n, titre } | null, html, brut }]. */
export function document_(pages, { titre, version }) {
  const total = Math.max(...pages.map((p) => p.chapitre?.n ?? 0))
  const body = pages
    .map(({ chapitre: c, html, classe = '' }, i) => {
      if (classe === 'couverture') return `<div class="page couverture">${html}</div>`
      const tab = c ? `<div class="onglet" style="top:${19 + ((c.n - 1) * (240 - 17)) / Math.max(1, total - 1)}mm">${c.n}</div>` : ''
      return (
        `<div class="page ${classe}"><div class="contenu">${html}</div>${tab}` +
        `<div class="pied"><span>${c ? c.titre : 'Guide de Tapakila'}</span><span>Tapakila ${version} &ensp; <b>${i + 1}</b></span></div></div>`
      )
    })
    .join('\n')
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${titre}</title><style>${CSS}</style></head><body>${body}<script>${SCRIPT}</script></body></html>`
}
