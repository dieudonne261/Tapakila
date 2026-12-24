// Choix et lecture d'une image par Windows : l'interface ne donne et ne reçoit aucun chemin.
import { dialog, nativeImage, type BrowserWindow } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { t } from '../../shared/i18n'
import { AppError } from '../errors'

const MAX_BYTES = 10 * 1024 * 1024
/** Assez pour 12 mm de haut à l'impression. */
const MAX_WIDTH = 600
const MAX_HEIGHT = 300

export async function pickImage(parent: BrowserWindow | null): Promise<Uint8Array | null> {
  const options: Electron.OpenDialogOptions = {
    title: t('business.logoChoose'),
    properties: ['openFile'],
    filters: [{ name: t('business.logoFiles'), extensions: ['png', 'jpg', 'jpeg'] }]
  }
  const { canceled, filePaths } = await (parent ? dialog.showOpenDialog(parent, options) : dialog.showOpenDialog(options))
  const [path] = filePaths
  if (canceled || path === undefined) return null
  try {
    if ((await stat(path)).size > MAX_BYTES) throw new AppError('LOGO_INVALID')
    return await readFile(path)
  } catch {
    throw new AppError('LOGO_INVALID')
  }
}

export function toPng(bytes: Uint8Array): Buffer | null {
  const image = nativeImage.createFromBuffer(Buffer.from(bytes))
  if (image.isEmpty()) return null
  const { width, height } = image.getSize()
  const scale = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height)
  if (scale === 1) return image.toPNG()
  const side = (length: number): number => Math.max(1, Math.round(length * scale))
  return image.resize({ width: side(width), height: side(height), quality: 'best' }).toPNG()
}
