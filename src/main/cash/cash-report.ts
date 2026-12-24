// Mise en page des clôtures de caisse, imprimées ou enregistrées en PDF.
import type { CashClosing, CashHistory, CashMovement } from '../../shared/api'
import { cashLines, clockText, gapText, periodText, priceText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { esc, reportPage } from '../export/report-page'

export interface CashHeader {
  businessName: string
  logoUrl: string | null
  printedAt: Date
}

const money = (amount: number, currency: string): string => esc(priceText(amount, currency))
const figure = (label: string, value: string): string => `<div>${esc(label)}<b>${value}</b></div>`

function page(title: string, header: CashHeader, body: string): { title: string; html: string } {
  const { businessName: subtitle, logoUrl, printedAt } = header
  return { title, html: reportPage({ title, subtitle, logoUrl, printedAt: clockText(printedAt.toISOString()), body }) }
}

export function renderClosing(
  closing: CashClosing,
  movements: readonly CashMovement[],
  header: CashHeader
): { title: string; html: string } {
  const { currency } = closing
  const lines = cashLines(closing)
    .map((line) => `<tr><td>${esc(line.label)}</td><td class="n">${esc(line.amount)}</td></tr>`)
    .join('')
  const moves =
    movements.length === 0
      ? ''
      : `<h2>${esc(t('cash.movements'))}</h2><table><thead><tr><th>${esc(t('cash.columns.at'))}</th>` +
        `<th>${esc(t('cash.columns.kind'))}</th><th>${esc(t('cash.columns.reason'))}</th>` +
        `<th class="n">${esc(t('cash.columns.amount'))}</th></tr></thead><tbody>` +
        [...movements]
          .reverse()
          .map(
            (m) =>
              `<tr><td class="d">${clockText(m.at)}</td><td>${esc(t(`cash.kinds.${m.kind}`))}</td><td>${esc(m.reason)}</td>` +
              `<td class="n">${money(m.amount, currency)}</td></tr>`
          )
          .join('') +
        '</tbody></table>'
  const closedAt = clockText(closing.closedAt)
  return page(
    // « 24/12/2026 19 h 05 » : les deux-points sont interdits dans un nom de fichier.
    t('cash.closingTitle', { date: closedAt.replace(':', ' h ') }),
    header,
    `<section class="figures">${figure(t('cash.expected'), money(closing.expected, currency))}` +
      `${figure(t('cash.counted'), money(closing.counted, currency))}${figure(t('cash.gap'), esc(gapText(closing.gap, currency)))}</section>` +
      (closing.comment === '' ? '' : `<p>${esc(t('cash.commentLine', { comment: closing.comment }))}</p>`) +
      `<h2>${esc(t('cash.detail', { from: clockText(closing.openedAt), to: closedAt }))}</h2><table><tbody>${lines}` +
      `<tr class="sum"><td>${esc(t('cash.expected'))}</td><td class="n">${money(closing.expected, currency)}</td></tr></tbody></table>` +
      moves
  )
}

export function renderHistory(history: CashHistory, header: CashHeader): { title: string; html: string } {
  const heads = ['closedAt', 'sales', 'expected', 'counted', 'gap', 'comment'] as const
  const right = new Set<string>(['sales', 'expected', 'counted', 'gap'])
  const rows = [...history.closings]
    .reverse()
    .map(
      (c) =>
        `<tr><td class="d">${clockText(c.closedAt)}</td><td class="n">${money(c.sales.amount, c.currency)}</td><td class="n">${money(c.expected, c.currency)}</td>` +
        `<td class="n">${money(c.counted, c.currency)}</td><td class="n">${esc(gapText(c.gap, c.currency))}</td><td>${esc(c.comment)}</td></tr>`
    )
    .join('')
  return page(
    t('cash.historyTitle', { period: periodText('month', history.period.from) }),
    header,
    `<section class="figures">${figure(t('cash.closings'), String(history.closings.length))}` +
      history.totals
        .map(
          ({ currency, missing, extra }) =>
            figure(t('cash.missingTotal'), money(Math.abs(missing), currency)) + figure(t('cash.extraTotal'), money(extra, currency))
        )
        .join('') +
      '</section>' +
      `<h2>${esc(t('cash.closings'))}</h2><table><thead><tr>` +
      heads.map((h) => `<th${right.has(h) ? ' class="n"' : ''}>${esc(t(`cash.columns.${h}`))}</th>`).join('') +
      `</tr></thead><tbody>${rows}</tbody></table>`
  )
}
