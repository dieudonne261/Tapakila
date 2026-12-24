// Page A4 des rapports (ventes, caisse) : logo, titre, chiffres et tableaux.
import { t } from '../../shared/i18n'

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!)

const CSS = `
@page { size: A4; margin: 14mm 14mm 16mm }
* { box-sizing: border-box }
body { margin: 0; font: 10pt/1.4 "Segoe UI", Arial, sans-serif; color: #000 }
header { display: flex; align-items: center; gap: 4mm; padding-bottom: 4mm; border-bottom: .5mm solid #000 }
header img { height: 12mm; max-width: 40mm; object-fit: contain }
header div { flex: 1 }
h1 { margin: 0; font-size: 16pt; line-height: 1.2 }
h2 { margin: 7mm 0 2mm; font-size: 11.5pt; break-after: avoid }
.figures { display: flex; gap: 12mm; margin-top: 6mm }
.figures b { display: block; font-size: 17pt; line-height: 1.25 }
table { width: 100%; border-collapse: collapse }
th, td { padding: 1.2mm 2mm; text-align: left; border-bottom: .2mm solid #bbb }
th { border-bottom: .4mm solid #000 }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap }
.d { white-space: nowrap }
tr { break-inside: avoid }
.sum td { font-weight: 600; border-top: .4mm solid #000 }
.cancelled td { text-decoration: line-through; color: #555 }
.cancelled td.reason { text-decoration: none }
`

/** Règle de sécurité de la page : aucune image, sauf le logo s'il y en a un. */
export const imageSource = (logoUrl: string | null): string => (logoUrl === null ? '' : `img-src ${logoUrl.split(':')[0]}:; `)

/** `subtitle` et `title` sont du texte ; `body` est du HTML déjà protégé. */
export function reportPage(page: {
  title: string
  subtitle: string
  logoUrl: string | null
  printedAt: string
  body: string
}): string {
  return (
    '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${imageSource(page.logoUrl)}style-src 'unsafe-inline'">` +
    `<title>${esc(page.title)}</title><style>${CSS}</style></head><body>` +
    `<header>${page.logoUrl === null ? '' : `<img src="${esc(page.logoUrl)}" alt="">`}<div><h1>${esc(page.title)}</h1>` +
    `${esc(page.subtitle)}</div><div class="n">${esc(t('sales.printedAt', { date: page.printedAt }))}</div></header>` +
    `${page.body}</body></html>`
  )
}
