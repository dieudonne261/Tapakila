import type { DB } from '../db/database'
import { AppError } from '../errors'

export interface LogoServiceDeps {
  db: DB
  /** Logo des premières versions, réservées à Dede Services : gardé sur les PC qui l'avaient. */
  legacy: () => Buffer
  /** Demande une image au gérant ; `null` : annulé. */
  pick: () => Promise<Uint8Array | null>
  /** Image réduite, en PNG ; `null` : illisible. */
  toPng: (image: Uint8Array) => Buffer | null
}

/** Logo du commerce, dans la base : les sauvegardes le contiennent. */
export class LogoService {
  constructor(private readonly deps: LogoServiceDeps) {}

  png(): Buffer | null {
    const png = this.deps.db.prepare('select png from business_logo').pluck().get() as Buffer | undefined
    if (png === undefined) return null
    return png.length > 0 ? png : this.save(this.deps.legacy())
  }

  /** Pour l'interface : elle n'a accès à aucun fichier. */
  url(): string | null {
    const png = this.png()
    return png && `data:image/png;base64,${png.toString('base64')}`
  }

  /** Renvoie le logo en place après le choix, inchangé si le gérant annule. */
  async choose(): Promise<string | null> {
    const image = await this.deps.pick()
    if (image !== null) {
      const png = this.deps.toPng(image)
      if (png === null) throw new AppError('LOGO_INVALID')
      this.save(png)
    }
    return this.url()
  }

  remove(): null {
    this.deps.db.prepare('delete from business_logo').run()
    return null
  }

  private save(png: Buffer): Buffer {
    this.deps.db
      .prepare('insert into business_logo(id, png) values (1, ?) on conflict(id) do update set png = excluded.png')
      .run(png)
    return png
  }
}
