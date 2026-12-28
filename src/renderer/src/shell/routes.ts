import type { PageId } from './NavMenu'

/** Sous-pages de Réglages, comme dans l'application Paramètres de Windows. */
export type SettingsSection = 'home' | 'business' | 'routers' | 'tickets' | 'appearance' | 'account' | 'data'

export interface Route {
  page: PageId
  /** Seulement pour `settings` ; `home` par défaut. */
  section?: SettingsSection
  /** Seulement pour `tickets` : ouvre la génération, ou l'impression du dernier lot. */
  open?: 'generate' | 'print'
}

export type Navigate = (route: Route) => void
