import type { PrintPreview } from '../../shared/api'
import { dataText, longDuration, priceText, validityText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { missingInfo, perPage, type SheetModel } from '../../shared/print'
import { SAMPLE_BATCH, SAMPLE_WIFI, sampleCode, sampleRandom, sampleTariffs } from '../../shared/sample'
import { AppError } from '../errors'
import type { BatchRow } from '../tickets/ticket-repository'
import type { Printable } from '../tickets/ticket-service'
import { renderSheets } from './sheet-html'

export interface PrintEngine {
  /** Adresse du logo pour les documents ; `null` : ce commerce n'en a pas. */
  readonly logoUrl: string | null
  /** `pages` : nombre attendu, vérifié ; `footer` : texte au bas de chaque page, avec son numéro. */
  toPdf(html: string, opts: { pages?: number; footer?: string }): Promise<Uint8Array>
  /** Ouvre la fenêtre d'impression de Windows ; `false` : annulée. `pages` : compté dans le document si absent. */
  print(pdf: Uint8Array, pages?: number): Promise<boolean>
  /** Demande où enregistrer (PDF ou Excel, selon l'extension) ; `false` : annulé. */
  save(data: Uint8Array, fileName: string): Promise<boolean>
}

export interface PrintServiceDeps {
  tickets: { printable(batchId: number): Promise<Printable>; markPrinted(batchId: number): void }
  routers: { list(): { id: number; wifiName: string; loginAddress: string }[] }
  settings: { get(): { businessName: string; ticketContact: string; currency: string } }
  engine: PrintEngine
}

interface Doc {
  id: number
  batchId: number
  pdf: Uint8Array
  pages: number
  fileName: string
}

function durationText(batch: BatchRow): string {
  const parts = [
    batch.validity === '' ? '' : longDuration(batch.validity),
    batch.timeLimit === '' ? '' : t('print.sheet.max', { time: validityText(batch.timeLimit) }),
    batch.dataLimit === null ? '' : dataText(batch.dataLimit)
  ].filter((part) => part !== '')
  return parts.length === 0 ? t('print.sheet.unlimited') : parts.join(', ')
}

/** Impression des lots. Le dernier document reste en mémoire, jamais sur le disque : il contient des codes. */
export class PrintService {
  private doc: Doc | null = null
  private lastId = 0

  constructor(private readonly deps: PrintServiceDeps) {}

  async prepare(input: { id: number; model: SheetModel }): Promise<PrintPreview> {
    const { tickets, routers, settings, engine } = this.deps
    const id = ++this.lastId
    const { batch, tickets: list, used, checked } = await tickets.printable(input.id)
    const router = routers.list().find((r) => r.id === batch.routerId)
    if (!router) throw new AppError('NOT_FOUND')
    const { businessName, ticketContact: contact } = settings.get()
    const info = { contact, wifiName: router.wifiName, loginAddress: router.loginAddress }
    const missing = missingInfo(input.model, info)
    if (missing.length > 0) {
      throw new AppError('PRINT_INFO_MISSING', missing.map((field) => t(`print.fields.${field}`)).join(', '))
    }

    const date = new Date(batch.createdAt).toLocaleDateString('fr-FR')
    const title = `Tickets ${batch.profile} ${date.replaceAll('/', '-')}`
    const pages = Math.ceil(list.length / perPage(input.model))
    const pdf = await engine.toPdf(
      renderSheets({
        ...info,
        model: input.model,
        title,
        businessName,
        logoUrl: engine.logoUrl,
        mode: batch.mode,
        duration: durationText(batch),
        price: priceText(batch.price, batch.currency),
        footer: t('print.sheet.footer', { comment: batch.comment, profile: batch.profile, date }),
        tickets: list
      }),
      { pages }
    )
    // Un autre aperçu demandé (ou un verrouillage) entre-temps : ce document ne sert plus.
    if (id === this.lastId) {
      // Le nom du profil vient du routeur : sans les caractères refusés par Windows.
      const fileName = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-') + '.pdf'
      this.doc = { id, batchId: batch.id, pdf, pages, fileName }
    }
    return { id, pdf, pages, tickets: list.length, used, checked }
  }

  /** Planche d'exemple au nom du commerce, pour la visite guidée. Elle n'est pas gardée : aucun de ses codes n'existe. */
  async sample({ model }: { model: SheetModel }): Promise<PrintPreview> {
    const { settings, engine } = this.deps
    const { businessName, ticketContact, currency } = settings.get()
    const [tariff] = sampleTariffs(currency)
    const random = sampleRandom(SAMPLE_BATCH.seed)
    const tickets = Array.from({ length: SAMPLE_BATCH.quantity }, (_, i) => {
      const code = sampleCode(random)
      return { number: i + 1, code, password: code }
    })
    const pages = Math.ceil(tickets.length / perPage(model))
    const pdf = await engine.toPdf(
      renderSheets({
        ...SAMPLE_WIFI,
        contact: ticketContact || t('demo.contact'),
        model,
        title: t('demo.sheet'),
        businessName,
        logoUrl: engine.logoUrl,
        mode: 'code',
        duration: longDuration(tariff!.validity),
        price: priceText(tariff!.price, currency),
        footer: t('demo.sheet'),
        tickets
      }),
      { pages }
    )
    return { id: 0, pdf, pages, tickets: tickets.length, used: 0, checked: true }
  }

  async print({ id }: { id: number }): Promise<boolean> {
    const doc = this.current(id)
    const printed = await this.deps.engine.print(doc.pdf, doc.pages)
    if (printed) this.deps.tickets.markPrinted(doc.batchId)
    return printed
  }

  async save({ id }: { id: number }): Promise<boolean> {
    const doc = this.current(id)
    return this.deps.engine.save(doc.pdf, doc.fileName)
  }

  /** Verrouillage : le document est oublié, y compris celui en préparation. */
  clear(): void {
    this.lastId += 1
    this.doc = null
  }

  private current(id: number): Doc {
    if (this.doc?.id !== id) throw new AppError('NOT_FOUND')
    return this.doc
  }
}
