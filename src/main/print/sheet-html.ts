// Planches A4 en HTML : une grille de tickets par page, sans script. Chromium en fait le PDF.
import type { TicketMode } from '../../shared/api'
import { t } from '../../shared/i18n'
import { perPage, SHEETS, type PrintInfo, type SheetModel } from '../../shared/print'
import { imageSource } from '../export/report-page'

export interface SheetTicket {
  /** Position dans le lot, la même à chaque réimpression. */
  number: number
  code: string
  password: string
}

export interface SheetData extends PrintInfo {
  model: SheetModel
  title: string
  businessName: string
  /** `null` : le nom prend toute la largeur. */
  logoUrl: string | null
  mode: TicketMode
  duration: string
  price: string
  /** Bas de page : lot, profil, date. */
  footer: string
  tickets: readonly SheetTicket[]
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!)

/** Taille (pt) qui fait tenir `chars` caractères dans `width` points ; `em` : largeur moyenne d'un caractère. */
function fit(max: number, width: number, chars: number, em: number): number {
  return Math.floor(Math.min(max, width / (Math.max(chars, 1) * em)) * 10) / 10
}

/** Sur une ligne si elle reste lisible, sinon sur deux ; un nom très long est abrégé plutôt qu'illisible. */
function fitName(max: number, width: number, chars: number, em: number): number {
  const one = fit(max, width, chars, em)
  return one >= max * 0.8 ? one : Math.max(max * 0.6, fit(max * 0.8, width * 2, chars, em * 1.25))
}

/** Largeurs utiles en points et tailles les plus grandes, selon la grille et les marges du CSS. */
const SIZES = {
  normal: { name: [10.5, 94], logo: 38, code: [19, 156], pair: [14, 104], info: [12, 163] },
  small: { name: [8, 70], logo: 25, code: [15, 117], pair: [10, 90], info: [9.5, 123] }
} as const satisfies Record<SheetModel, { logo: number } & Record<string, number | readonly [number, number]>>

const CSS = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #000; background: #fff }
.page { position: relative; width: 210mm; height: 297mm; padding: 8mm; overflow: hidden; break-after: page }
.page:last-child { break-after: auto }
.grid { display: grid }
.ticket { display: flex; flex-direction: column; justify-content: space-between; min-width: 0; overflow: hidden;
  border: 0 dashed #000; border-width: 0 .3mm .3mm 0 }
.top { border-top-width: .3mm }
.left { border-left-width: .3mm }
.head { display: flex; align-items: center; gap: 1.5mm; border-bottom: .4mm solid #000; font-weight: 700; line-height: 1.1 }
.head img { display: block; object-fit: contain }
/* La marge basse laisse voir la queue des lettres y, g et p, sans déplacer la ligne. */
.name { flex: 1; min-width: 0; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical;
  -webkit-line-clamp: 2; overflow: hidden; padding-bottom: .14em; margin-bottom: -.14em }
.number { font-weight: 400; white-space: nowrap }
.code { border: .6mm solid #000; border-radius: 1mm; text-align: center }
.value { font-family: Consolas, monospace; font-weight: 700; line-height: 1.1; white-space: nowrap }
.one .value { display: block; letter-spacing: .16em; margin-right: -.16em }
.pair { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 1.5mm; text-align: left }
.pair .value { letter-spacing: .08em }
.info { display: flex; justify-content: space-between; gap: 2mm; font-weight: 700; white-space: nowrap }
.how { overflow-wrap: anywhere }
.footer { position: absolute; left: 8mm; right: 8mm; bottom: 2.5mm; display: flex; justify-content: space-between; font-size: 7pt }
.normal .grid { grid-template-columns: repeat(3, 1fr); grid-auto-rows: 46.8mm }
.normal .ticket { padding: 2.3mm 3mm }
.normal .head { height: 8.4mm; padding-bottom: 1mm }
.normal .head img { height: 7mm; max-width: 12mm }
.normal .number, .normal .label { font-size: 8pt }
.normal .code { padding: .6mm }
.normal .how { line-height: 1.25 }
.normal .contact { padding-top: .8mm; border-top: .2mm dotted #000; text-align: center; white-space: nowrap }
.small .grid { grid-template-columns: repeat(4, 1fr); grid-auto-rows: 28.1mm }
.small .ticket { padding: 1.3mm 2mm }
.small .head { height: 5.4mm; padding-bottom: .5mm }
.small .head img { height: 4.5mm; max-width: 7.7mm }
.small .number, .small .label { font-size: 7pt }
.small .code { padding: .3mm .8mm }
.small .how { text-align: center; line-height: 1.15 }
`

const size = (pt: number): string => `style="font-size:${pt}pt"`

function codeBox(d: SheetData, ticket: SheetTicket): string {
  const normal = d.model === 'normal'
  if (d.mode === 'code') {
    const [max, width] = SIZES[d.model].code
    const label = normal ? `<div class="label">${esc(t('print.sheet.code'))}</div>` : ''
    const value = `<span class="value" ${size(fit(max, width, ticket.code.length, 0.71))}>${esc(ticket.code)}</span>`
    return `<div class="code one">${label}${value}</div>`
  }
  const [max, width] = SIZES[d.model].pair
  const pt = size(fit(max, width, Math.max(ticket.code.length, ticket.password.length), 0.63))
  const line = (label: string, value: string): string =>
    `<span class="label">${esc(label)}</span><span class="value" ${pt}>${esc(value)}</span>`
  return (
    '<div class="code pair">' +
    line(t(normal ? 'print.sheet.user' : 'print.sheet.userShort'), ticket.code) +
    line(t(normal ? 'print.sheet.password' : 'print.sheet.passwordShort'), ticket.password) +
    '</div>'
  )
}

function howTo(d: SheetData): string {
  const wifi = `<b>${esc(d.wifiName)}</b>`
  const chars = d.wifiName.length + d.loginAddress.length
  if (d.model === 'small') {
    const pt = chars <= 22 ? 7 : chars <= 46 ? 6.5 : 5.6
    return `<div class="how" ${size(pt)}>WiFi ${wifi} ${esc(t('print.sheet.then'))} <b>${esc(d.loginAddress)}</b></div>`
  }
  const pt = chars <= 24 ? 8.5 : chars <= 46 ? 7.5 : 6.5
  const last = t(d.mode === 'code' ? 'print.sheet.typeCode' : 'print.sheet.typePair')
  return (
    `<div class="how" ${size(pt)}>${esc(t('print.sheet.connect'))} ${wifi}, ${esc(t('print.sheet.open'))} ` +
    `<b>http://${esc(d.loginAddress)}</b> ${esc(last)}</div>` +
    `<div class="contact" ${size(fit(7.5, 163, d.contact.length, 0.56))}>${esc(d.contact)}</div>`
  )
}

export function renderSheets(d: SheetData): string {
  const { columns } = SHEETS[d.model]
  const count = perPage(d.model)
  const pages = Math.ceil(d.tickets.length / count)
  const sizes = SIZES[d.model]
  const nameWidth = sizes.name[1] + (d.logoUrl === null ? sizes.logo : 0)
  const name = size(fitName(sizes.name[0], nameWidth, d.businessName.length, 0.6))
  const logo = d.logoUrl === null ? '' : `<img src="${esc(d.logoUrl)}" alt="">`
  const info = size(fit(sizes.info[0], sizes.info[1], d.duration.length + d.price.length + 2, 0.6))
  const tail =
    `<div class="info" ${info}><span>${esc(d.duration)}</span><span>${esc(d.price)}</span></div>` + howTo(d) + '</div>'

  const ticket = (item: SheetTicket, i: number): string =>
    // Traits de coupe communs : seuls la première ligne et le premier rang portent le bord extérieur.
    `<div class="ticket${i < columns ? ' top' : ''}${i % columns === 0 ? ' left' : ''}">` +
    `<div class="head">${logo}<span class="name" ${name}>${esc(d.businessName)}</span>` +
    `<span class="number">N° ${item.number}</span></div>` +
    codeBox(d, item) +
    tail

  const page = (n: number): string =>
    `<div class="page ${d.model}"><div class="grid">` +
    d.tickets.slice(n * count, (n + 1) * count).map(ticket).join('') +
    `</div><div class="footer"><span>${esc(d.footer)}</span>` +
    `<span>${esc(t('print.sheet.page', { n: n + 1, total: pages }))}</span></div></div>`

  return (
    '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${imageSource(d.logoUrl)}style-src 'unsafe-inline'">` +
    `<title>${esc(d.title)}</title><style>${CSS}</style></head><body>` +
    Array.from({ length: pages }, (_, n) => page(n)).join('') +
    '</body></html>'
  )
}
