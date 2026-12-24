// Planches de tickets : modèles et informations à remplir, communs à l'aperçu et à l'impression.
export type SheetModel = 'normal' | 'small'
export const SHEET_MODELS: readonly SheetModel[] = ['normal', 'small']

export const SHEETS: Record<SheetModel, { columns: number; rows: number }> = {
  normal: { columns: 3, rows: 6 },
  small: { columns: 4, rows: 10 }
}

export const perPage = (model: SheetModel): number => SHEETS[model].columns * SHEETS[model].rows

export interface PrintInfo {
  contact: string
  wifiName: string
  loginAddress: string
}
export type PrintField = keyof PrintInfo

const REQUIRED: Record<SheetModel, readonly PrintField[]> = {
  normal: ['contact', 'wifiName', 'loginAddress'],
  small: ['wifiName', 'loginAddress']
}

/** Informations du modèle encore vides : un ticket sans elles ne sert pas au client. */
export function missingInfo(model: SheetModel, info: PrintInfo): PrintField[] {
  return REQUIRED[model].filter((field) => info[field].trim() === '')
}
