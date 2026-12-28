import { BrowserWindow, dialog, type OpenDialogOptions, type SaveDialogOptions } from 'electron'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { ImportSummary } from '../../shared/api'
import { t } from '../../shared/i18n'
import { localIso } from '../../shared/periods'
import type { DB } from '../db/database'
import { AppError } from '../errors'
import type { SecretBox } from '../secrets/secret-box'
import { askErase, askImport, forget, waitingFile } from './requests'
import { exportData, inspectData } from './transfer'

export interface DataServiceDeps {
  db: DB
  secrets: SecretBox
  dataDir: string
  /** Version de base que ce logiciel sait lire. */
  latest: number
  parent: () => BrowserWindow | null
  /** Ferme Tapakila et le rouvre : la demande s'exécute entre les deux. */
  restart: () => void
}

/** Exporter, importer, tout effacer. L'interface ne donne et ne reçoit aucun chemin. */
export class DataService {
  private ready = false

  constructor(private readonly deps: DataServiceDeps) {}

  /** `false` : le gérant a renoncé. `password` a été vérifié. */
  async export(password: string): Promise<boolean> {
    const { db, secrets, parent } = this.deps
    const options: SaveDialogOptions = {
      title: t('data.export.action'),
      defaultPath: `Tapakila ${localIso(new Date()).slice(0, 10)}.tapakila`,
      filters: [{ name: t('data.fileType'), extensions: ['tapakila'] }]
    }
    const window = parent()
    const { canceled, filePath } = await (window ? dialog.showSaveDialog(window, options) : dialog.showSaveDialog(options))
    if (canceled || !filePath) return false
    await exportData({ db, secrets, password, path: filePath })
    return true
  }

  /** Choix du fichier, puis lecture d'une copie : le fichier du gérant n'est jamais ouvert en écriture. */
  async pick(): Promise<ImportSummary | null> {
    const { dataDir, latest, parent } = this.deps
    const options: OpenDialogOptions = {
      title: t('data.import.action'),
      properties: ['openFile'],
      filters: [{ name: t('data.fileType'), extensions: ['tapakila', 'db'] }]
    }
    const window = parent()
    const { canceled, filePaths } = await (window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options))
    const [path] = filePaths
    if (canceled || path === undefined) return null
    const waiting = waitingFile(dataDir)
    this.ready = false
    forget(waiting)
    try {
      copyFileSync(path, waiting)
    } catch {
      throw new AppError('IMPORT_INVALID')
    }
    try {
      const summary = inspectData(waiting, latest)
      this.ready = true
      return summary
    } catch (err) {
      forget(waiting)
      throw err
    }
  }

  /** Remplace les données par celles du fichier choisi ; les actuelles restent dans les sauvegardes. */
  async import(): Promise<void> {
    if (!this.ready) throw new AppError('NOT_FOUND')
    const { db, dataDir, restart } = this.deps
    const backups = join(dataDir, 'backups')
    mkdirSync(backups, { recursive: true })
    const stamp = localIso(new Date()).replace('T', '-').replaceAll(':', '')
    await db.backup(join(backups, `avant-import-${stamp}.db`))
    this.ready = false
    askImport(dataDir)
    restart()
  }

  reset(): void {
    askErase(this.deps.dataDir)
    this.deps.restart()
  }
}
