import type { PageId } from './NavMenu'

/** Sous-pages de Réglages, comme dans l'application Paramètres de Windows. */
export type SettingsSection = 'home' | 'routers' | 'appearance' | 'account'

export interface Route {
  page: PageId
  /** Seulement pour `settings` ; `home` par défaut. */
  section?: SettingsSection
  /** Seulement pour `tickets` : ouvre le formulaire de génération. */
  open?: 'generate'
}

export type Navigate = (route: Route) => void
