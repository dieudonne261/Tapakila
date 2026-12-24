import { expect, test } from 'vitest'
import { dataText, longDuration } from '../../shared/format'
import { missingInfo } from '../../shared/print'
import { RouterTicketInfoSchema } from '../../shared/schemas'
import { renderSheets, type SheetData } from './sheet-html'

const data = (patch: Partial<SheetData> = {}): SheetData => ({
  model: 'normal',
  title: 'Tickets',
  businessName: 'Dede Services',
  logoUrl: 'tapakila-doc://doc/logo.png',
  contact: 'Fénérive-Est',
  wifiName: 'Dede-WiFi',
  loginAddress: 'dede.wifi',
  mode: 'code',
  duration: '1 jour',
  price: '1 500 Ar',
  footer: 'Lot vc-123',
  tickets: Array.from({ length: 41 }, (_, i) => ({ number: i + 1, code: `code${i + 1}`, password: `passe${i + 1}` })),
  ...patch
})
const count = (html: string, text: string): number => html.split(text).length - 1

test('18 ou 40 tickets par page, chacun une seule fois', () => {
  const normal = renderSheets(data())
  expect(count(normal, 'class="page ')).toBe(3)
  expect(count(normal, 'class="ticket')).toBe(41)
  expect(normal).toContain('Page 3 sur 3')
  const small = renderSheets(data({ model: 'small' }))
  expect(count(small, 'class="page ')).toBe(2)
  for (let i = 1; i <= 41; i++) expect(count(small, `>code${i}<`)).toBe(1)
})

test('le mot de passe n’apparaît que s’il est différent du code', () => {
  expect(renderSheets(data())).not.toContain('passe1<')
  expect(renderSheets(data({ mode: 'pair' }))).toContain('>passe1<')
})

test('textes spéciaux imprimés tels quels, jamais lus comme du HTML', () => {
  const html = renderSheets(data({ wifiName: '<img src=x>&"', businessName: "L'Été <b>", contact: '</div><script>' }))
  expect(html).toContain('&lt;img src=x&gt;&amp;&quot;')
  expect(html).toContain('L&#39;Été &lt;b&gt;')
  expect(html).not.toContain('<script')
})

test('la page n’autorise que le logo et son style', () => {
  expect(renderSheets(data())).toContain("default-src 'none'; img-src tapakila-doc:; style-src 'unsafe-inline'")
})

test('commerce sans logo : aucune image, et plus de place pour le nom', () => {
  const long = 'Cyber Soa Tamatave'
  const size = (html: string): number => Number(/class="name" style="font-size:([\d.]+)pt/.exec(html)![1])
  for (const model of ['normal', 'small'] as const) {
    const html = renderSheets(data({ model, logoUrl: null, businessName: long }))
    expect(html).not.toContain('<img')
    expect(html).toContain("default-src 'none'; style-src 'unsafe-inline'")
    expect(size(html)).toBeGreaterThan(size(renderSheets(data({ model, businessName: long }))))
  }
})

test('informations manquantes selon le modèle', () => {
  const info = { contact: '', wifiName: ' ', loginAddress: 'dede.wifi' }
  expect(missingInfo('normal', info)).toEqual(['contact', 'wifiName'])
  expect(missingInfo('small', info)).toEqual(['wifiName'])
})

test('durées et données en toutes lettres', () => {
  expect([longDuration('1d'), longDuration('1w'), longDuration('90m'), longDuration('2h')]).toEqual([
    '1 jour',
    '7 jours',
    '90 minutes',
    '2 heures'
  ])
  expect([dataText(500 * 1024 ** 2), dataText(1.5 * 1024 ** 3)]).toEqual(['500 Mo', '1,5 Go'])
})

test('adresse de connexion : http:// retiré, https et espaces refusés', () => {
  const parse = (loginAddress: string) => RouterTicketInfoSchema.safeParse({ id: 1, wifiName: '', loginAddress })
  expect(parse(' http://dede.wifi/ ').data?.loginAddress).toBe('dede.wifi')
  expect(parse('10.5.50.1/login').success).toBe(true)
  expect(parse('').success).toBe(true)
  for (const bad of ['https://dede.wifi', 'dede wifi', 'a'.repeat(41), '"x']) expect(parse(bad).success).toBe(false)
})
