// Mise en forme d'un rapport de ventes : planche PDF et classeur Excel.
import type { SalesReport, SaleTotal } from '../../shared/api'
import { priceText } from '../../shared/format'
import { t } from '../../shared/i18n'
import type { PeriodKind } from '../../shared/periods'
import { buildXlsx, type Cell } from '../export/xlsx'

export interface ReportHeader {
  kind: PeriodKind
  /** « 24 décembre 2026 », « décembre 2026 ». */
  period: string
  /** Routeur, ou « Tous les routeurs ». */
  scope: string
  businessName: string
  logoUrl: string
  printedAt: string
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!)

const day = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

export function bucketText(kind: PeriodKind, name: string): string {
  return kind === 'day' ? t('sales.hour', { from: Number(name), to: Number(name) + 1 }) : day(name)
}

const CSS = `
@page { size: A4; margin: 14mm 14mm 16mm }
* { box-sizing: border-box }
body { margin: 0; font: 10pt/1.4 "Segoe UI", Arial, sans-serif; color: #000 }
header { display: flex; align-items: center; gap: 4mm; padding-bottom: 4mm; border-bottom: .5mm solid #000 }
header img { height: 12mm }
header div { flex: 1 }
h1 { margin: 0; font-size: 16pt; line-height: 1.2 }
h2 { margin: 7mm 0 2mm; font-size: 11.5pt; break-after: avoid }
.figures { display: flex; gap: 12mm; margin-top: 6mm }
.figures b { display: block; font-size: 17pt; line-height: 1.25 }
table { width: 100%; border-collapse: collapse }
th, td { padding: 1.2mm 2mm; text-align: left; border-bottom: .2mm solid #bbb }
th { border-bottom: .4mm solid #000 }
.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap }
tr { break-inside: avoid }
.cancelled td { text-decoration: line-through; color: #555 }
.cancelled td.reason { text-decoration: none }
`

export function renderReport(report: SalesReport, header: ReportHeader): string {
  const money = (amount: number): string => esc(priceText(amount, report.currency))
  const table = (title: string, first: string, rows: readonly SaleTotal[]): string =>
    rows.length === 0
      ? ''
      : `<h2>${esc(title)}</h2><table><thead><tr><th>${esc(first)}</th><th class="n">${esc(t('sales.tickets'))}</th>` +
        `<th class="n">${esc(t('sales.amount'))}</th></tr></thead><tbody>` +
        rows
          .map((r) => `<tr><td>${esc(r.name)}</td><td class="n">${r.count}</td><td class="n">${money(r.amount)}</td></tr>`)
          .join('') +
        '</tbody></table>'
  const buckets = report.buckets
    .filter((b) => b.count > 0)
    .map((b) => ({ ...b, name: bucketText(header.kind, b.name) }))
  // Un mois de ventes ligne par ligne ferait des dizaines de pages : le détail complet est dans Excel.
  const detail =
    header.kind !== 'day' || report.sales.length === 0
      ? ''
      : `<h2>${esc(t('sales.detail'))}</h2><table><thead><tr>` +
        [t('sales.columns.time'), t('sales.columns.code'), t('sales.columns.profile'), t('sales.columns.router')]
          .map((h) => `<th>${esc(h)}</th>`)
          .join('') +
        `<th class="n">${esc(t('sales.columns.price'))}</th></tr></thead><tbody>` +
        report.sales
          .map(
            (s) =>
              `<tr${s.cancelReason === null ? '' : ' class="cancelled"'}><td>${s.soldAt.slice(11, 19)}</td><td>${esc(s.code)}</td>` +
              `<td>${esc(s.profile)}</td><td${s.cancelReason === null ? '' : ' class="reason"'}>${esc(s.router)}` +
              `${s.cancelReason === null ? '' : esc(` (${t('sales.cancelledFor', { reason: s.cancelReason })})`)}</td>` +
              `<td class="n">${money(s.price)}</td></tr>`
          )
          .join('') +
        '</tbody></table>'
  return (
    '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${header.logoUrl.split(':')[0]}:; style-src 'unsafe-inline'">` +
    `<title>${esc(t('sales.reportTitle', { period: header.period }))}</title><style>${CSS}</style></head><body>` +
    `<header><img src="${esc(header.logoUrl)}" alt=""><div><h1>${esc(t('sales.reportTitle', { period: header.period }))}</h1>` +
    `${esc(header.businessName)}, ${esc(header.scope)}</div><div class="n">${esc(t('sales.printedAt', { date: header.printedAt }))}</div></header>` +
    `<section class="figures"><div>${esc(t('sales.amount'))}<b>${money(report.total.amount)}</b></div>` +
    `<div>${esc(t('sales.tickets'))}<b>${report.total.count}</b></div>` +
    `<div>${esc(t(report.period.current ? 'sales.previousSoFar' : 'sales.previous'))}<b>${money(report.previous.amount)}</b></div></section>` +
    table(t('sales.byProfile'), t('sales.columns.profile'), report.byProfile) +
    table(t('sales.byRouter'), t('sales.columns.router'), report.byRouter) +
    table(t(header.kind === 'day' ? 'sales.byHour' : 'sales.byDay'), t(header.kind === 'day' ? 'sales.columns.hour' : 'sales.columns.day'), buckets) +
    detail +
    '</body></html>'
  )
}

export function reportWorkbook(report: SalesReport, header: ReportHeader): Buffer {
  const group = (title: string, rows: readonly SaleTotal[]): Cell[][] =>
    rows.map((r) => [title, r.name, r.count, r.amount])
  const amount = t('sales.amountIn', { currency: report.currency })
  return buildXlsx([
    {
      name: t('sales.sheets.summary'),
      columns: [
        { header: header.period, width: 26 },
        { header: header.scope, width: 30 },
        { header: t('sales.tickets'), width: 16 },
        { header: amount, width: 18 }
      ],
      rows: [
        [t('sales.sheets.total'), null, report.total.count, report.total.amount],
        ...group(t('sales.byProfile'), report.byProfile),
        ...group(t('sales.byRouter'), report.byRouter),
        ...group(
          t(header.kind === 'day' ? 'sales.byHour' : 'sales.byDay'),
          report.buckets.filter((b) => b.count > 0).map((b) => ({ ...b, name: bucketText(header.kind, b.name) }))
        )
      ]
    },
    {
      name: t('sales.sheets.sales'),
      columns: [
        { header: t('sales.columns.date'), width: 20 },
        { header: t('sales.columns.code'), width: 20 },
        { header: t('sales.columns.profile'), width: 18 },
        { header: t('sales.columns.router'), width: 22 },
        { header: amount, width: 16 },
        { header: t('sales.columns.cancelled'), width: 34 }
      ],
      // Montant vide pour une vente annulée : une somme faite dans Excel donne le total du rapport.
      rows: report.sales.map((s) => [
        { date: s.soldAt },
        s.code,
        s.profile,
        s.router,
        s.cancelReason === null ? s.price : null,
        s.cancelReason === null
          ? null
          : t('sales.cancelledRow', { reason: s.cancelReason, price: priceText(s.price, s.currency) })
      ])
    }
  ])
}
