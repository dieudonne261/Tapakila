import { beforeEach, expect, test, vi } from 'vitest'
import { AppError } from '../errors'
import type { BatchRow } from '../tickets/ticket-repository'
import type { Printable } from '../tickets/ticket-service'
import { PrintService, type PrintEngine } from './print-service'

const batch = {
  id: 7, routerId: 1, routerName: 'Cyber 1', profile: '1/Jour', price: 1500, currency: 'Ar', validity: '1d', mode: 'code',
  prefix: '', kind: 'mixed', length: 6, note: '', comment: 'vc-123-12.24.26-', timeLimit: '2h', dataLimit: 500 * 1024 ** 2,
  createdAt: '2026-12-24T07:00:00.000Z', quantity: 20, cancelledAt: null, printedAt: null, created: 20, failed: 0, cancelled: 0
} satisfies BatchRow

let engine: { [K in 'toPdf' | 'print' | 'save']: ReturnType<typeof vi.fn<PrintEngine[K]>> }
let markPrinted: ReturnType<typeof vi.fn<(id: number) => void>>
let info: { wifiName: string; loginAddress: string }
let service: PrintService

beforeEach(() => {
  engine = {
    toPdf: vi.fn<PrintEngine['toPdf']>(async () => new Uint8Array([1, 2])),
    print: vi.fn<PrintEngine['print']>(async () => true),
    save: vi.fn<PrintEngine['save']>(async () => true)
  }
  markPrinted = vi.fn<(id: number) => void>()
  info = { wifiName: 'Dede-WiFi', loginAddress: 'dede.wifi' }
  const printable: Printable = {
    batch,
    tickets: Array.from({ length: 19 }, (_, i) => ({ number: i + 2, code: `c${i}`, password: `c${i}` })),
    used: 1,
    checked: true
  }
  service = new PrintService({
    tickets: { printable: async () => printable, markPrinted },
    routers: { list: () => [{ id: 1, ...info }] },
    settings: { get: () => ({ businessName: 'Dede Services', ticketContact: '', currency: '€' }) },
    engine: { logoUrl: 'x', ...engine }
  })
})

test('aperçu, puis impression du même document et date enregistrée', async () => {
  const preview = await service.prepare({ id: 7, model: 'small' })
  expect(preview).toMatchObject({ pages: 1, tickets: 19, used: 1, checked: true })
  const html = engine.toPdf.mock.calls[0]![0]
  expect(html).toContain('1 jour, 2 h max, 500 Mo')
  expect(html).toContain('N° 20<')
  expect(await service.print({ id: preview.id })).toBe(true)
  expect(engine.print).toHaveBeenCalledWith(preview.pdf, 1)
  expect(markPrinted).toHaveBeenCalledWith(7)
})

test('impression annulée ou échouée, PDF enregistré : aucune date', async () => {
  const { id } = await service.prepare({ id: 7, model: 'small' })
  engine.print.mockResolvedValueOnce(false)
  expect(await service.print({ id })).toBe(false)
  engine.print.mockRejectedValueOnce(new AppError('PRINT_FAILED'))
  await expect(service.print({ id })).rejects.toMatchObject({ code: 'PRINT_FAILED' })
  await service.save({ id })
  // Nom de fichier accepté par Windows, même si le profil contient « / ».
  expect(engine.save.mock.calls[0]![1]).toBe('Tickets 1-Jour 24-12-2026.pdf')
  expect(markPrinted).not.toHaveBeenCalled()
})

test('informations manquantes : bloqué, champs nommés', async () => {
  await expect(service.prepare({ id: 7, model: 'normal' })).rejects.toMatchObject({
    code: 'PRINT_INFO_MISSING',
    detail: 'contact'
  })
  info.wifiName = ''
  expect(engine.toPdf).not.toHaveBeenCalled()
})

test('seul le dernier aperçu s’imprime ; le verrouillage l’oublie, même en préparation', async () => {
  const first = await service.prepare({ id: 7, model: 'small' })
  const second = await service.prepare({ id: 7, model: 'small' })
  await expect(service.print({ id: first.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  service.clear()
  await expect(service.print({ id: second.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  const pending = service.prepare({ id: 7, model: 'small' })
  service.clear()
  const late = await pending
  await expect(service.print({ id: late.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
})

test('planche d’exemple de la visite : au nom du commerce, ni imprimable ni enregistrable', async () => {
  const sample = await service.sample({ model: 'small' })
  expect(sample).toMatchObject({ pages: 3, tickets: 90, used: 0 })
  const html = engine.toPdf.mock.calls[0]![0]
  expect(html).toContain('Dede Services')
  expect(html).toContain('0,50 €')
  await expect(service.print({ id: sample.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  await expect(service.save({ id: sample.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
