// Copie de la base à l'endroit choisi par le gérant, avant une réinitialisation par exemple.
import { dialog, type BrowserWindow } from 'electron'
import { t } from '../../shared/i18n'
import { AppError } from '../errors'
import { backupFileName } from './backup'
import type { DB } from './database'

/** `false` : le gérant a renoncé. Même format que les sauvegardes du jour : elle se restaure de la même façon. */
export async function saveCopy(db: DB, parent: BrowserWindow | null): Promise<boolean> {
  const options: Electron.SaveDialogOptions = {
    title: t('reset.copy'),
    defaultPath: backupFileName(new Date()),
    filters: [{ name: t('reset.copyFile'), extensions: ['db'] }]
  }
  const { canceled, filePath } = await (parent ? dialog.showSaveDialog(parent, options) : dialog.showSaveDialog(options))
  if (canceled || !filePath) return false
  try {
    await db.backup(filePath)
  } catch (err) {
    throw new AppError('PRINT_SAVE_FAILED', err instanceof Error ? err.message : String(err))
  }
  return true
}
