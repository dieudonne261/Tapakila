// Visite guidée : quel composant expliquer, sur quelle page, et comment l'amener à l'écran. Les textes sont dans
// src/shared/i18n/fr-guide.ts. À l'écran, `data-guide="<étape>"` désigne le composant expliqué.
import type { fr } from '../../../shared/i18n/fr'
import type { guideSteps } from '../../../shared/i18n/fr-guide'
import type { Route, SettingsSection } from '../shell/routes'

type Texts = typeof guideSteps
/** `window` : barre de titre et menu, présents sur toutes les pages. */
export type GuidePage = keyof Texts
type NameOf<P extends GuidePage> = keyof Texts[P] & string
export type StepId = { [P in GuidePage]: `${P}.${NameOf<P>}` }[GuidePage]

/**
 * Comment amener le composant à l'écran. Le guide n'appuie que sur les éléments marqués `data-guide-go`, et seuls des
 * onglets et des boutons qui ouvrent une fenêtre le sont : la visite ne change jamais rien chez le gérant.
 */
interface Reach {
  /** Onglet à choisir. */
  tab?: string
  /** Bouton qui ouvre la fenêtre (ou le menu) où se trouve le composant. */
  opener?: string
  /** Sous-page de Réglages. */
  section?: SettingsSection
  /** Ce qu'il faut pour que le composant soit à l'écran, quand il ne l'est pas toujours (textes `guide.when`). */
  when?: keyof typeof fr.guide.when
  /** Aucun composant à montrer : l'accueil et la fin. */
  free?: boolean
}

export interface Step extends Reach {
  id: StepId
  page: GuidePage
}

const on = <P extends GuidePage>(page: P, names: readonly NameOf<P>[], reach: Reach = {}): Step[] =>
  names.map((name) => ({ id: `${page}.${name}` as StepId, page, ...reach }))

const clients = { tab: 'active.clients' }
const subscribers = { tab: 'pppoe.subscribers' }
const batch: Reach = { when: 'batch' }
// Le mois plutôt que le jour : le matin, rien n'est encore vendu.
const month: Reach = { tab: 'sales.month', when: 'sale' }
const openCash: Reach = { when: 'openCash' }

export const STEPS: readonly Step[] = [
  ...on('window', ['welcome'], { free: true }),
  ...on('window', ['menu', 'router']),
  ...on('window', ['status'], { when: 'router' }),
  ...on('window', ['theme', 'lock', 'settings', 'guide']),
  ...on('dashboard', ['page']),
  ...on('dashboard', ['clients', 'online', 'alerts'], { when: 'router' }),
  ...on('dashboard', ['late'], { when: 'subscriber' }),
  ...on('dashboard', ['router', 'load', 'open'], { when: 'router' }),
  ...on('active', ['page', 'search', 'filter'], { ...clients, when: 'router' }),
  ...on('active', ['timeLeft', 'disconnect', 'disable', 'reset'], { ...clients, when: 'client' }),
  ...on('active', ['disabled'], { tab: 'active.disabled', when: 'router' }),
  ...on('active', ['hosts'], { tab: 'active.hosts', when: 'router' }),
  ...on('traffic', ['page']),
  ...on('traffic', ['chart', 'interfaces', 'side'], { when: 'router' }),
  ...on('tickets', ['page']),
  ...on('tickets', ['generate'], { when: 'router' }),
  ...on('tickets', ['profile', 'quantity', 'kind', 'mode', 'note', 'total'], {
    opener: 'tickets.generate',
    when: 'router'
  }),
  ...on('tickets', ['state'], batch),
  ...on('tickets', ['resume'], { when: 'cut' }),
  ...on('tickets', ['view', 'print'], batch),
  ...on('tickets', ['model', 'pages', 'output'], { opener: 'tickets.print', when: 'batch' }),
  ...on('tickets', ['cancel'], batch),
  ...on('profiles', ['page']),
  ...on('profiles', ['add'], { when: 'router' }),
  ...on('profiles', ['name', 'rate', 'price', 'shared', 'expire', 'validity', 'lock'], {
    opener: 'profiles.add',
    when: 'router'
  }),
  ...on('profiles', ['inactive'], { when: 'inactive' }),
  ...on('profiles', ['edit', 'copy', 'remove'], { when: 'router' }),
  ...on('sales', ['page', 'period', 'arrows', 'routers', 'change']),
  ...on('sales', ['chart', 'totals', 'export', 'cancel'], month),
  ...on('cash', ['page']),
  ...on('cash', ['float'], { when: 'closedCash' }),
  ...on('cash', ['routers'], { opener: 'cash.routers' }),
  ...on('cash', ['sales', 'in', 'out', 'expected', 'movements', 'close'], openCash),
  ...on('cash', ['counted', 'unused', 'gap', 'comment', 'final'], { ...openCash, opener: 'cash.close' }),
  ...on('cash', ['closings']),
  ...on('network', ['access'], { tab: 'network.access', when: 'router' }),
  ...on('network', ['add', 'bypass', 'block'], {
    tab: 'network.access',
    opener: 'network.add',
    when: 'router'
  }),
  ...on('network', ['toggle'], { tab: 'network.access', when: 'access' }),
  ...on('network', ['leases'], { tab: 'network.leases', when: 'router' }),
  ...on('network', ['keep'], { tab: 'network.leases', when: 'device' }),
  ...on('network', ['cookies'], { tab: 'network.cookies', when: 'router' }),
  ...on('pppoe', ['page'], subscribers),
  ...on('pppoe', ['profiles'], { tab: 'pppoe.profiles', when: 'router' }),
  ...on('pppoe', ['add'], { ...subscribers, when: 'router' }),
  ...on('pppoe', ['name', 'password', 'tracking'], {
    ...subscribers,
    opener: 'pppoe.add',
    when: 'router'
  }),
  ...on('pppoe', ['state'], { ...subscribers, when: 'subscriber' }),
  ...on('pppoe', ['connections'], { tab: 'pppoe.connections', when: 'router' }),
  ...on('pppoe', ['pay'], { ...subscribers, when: 'subscriber' }),
  ...on('pppoe', ['months', 'due', 'cash'], { ...subscribers, opener: 'pppoe.pay', when: 'subscriber' }),
  ...on('pppoe', ['suspend', 'payments'], { ...subscribers, opener: 'pppoe.more', when: 'subscriber' }),
  ...on('settings', ['business'], { section: 'business' }),
  ...on('settings', ['routers'], { section: 'routers' }),
  ...on('settings', ['test'], { section: 'routers', opener: 'settings.routers' }),
  ...on('settings', ['tickets'], { section: 'tickets' }),
  ...on('settings', ['appearance'], { section: 'appearance' }),
  ...on('settings', ['account'], { section: 'account' }),
  ...on('settings', ['updates'], { section: 'home' }),
  ...on('settings', ['end'], { section: 'home', free: true })
]

/** Place de l'étape `id` dans la visite ; -1 si ce composant n'a pas d'explication. */
export const stepIndex = (id: string): number => STEPS.findIndex((s) => s.id === id)

/** Dernière étape de sa page : la voix s'y arrête, la page suivante se demande. */
export const isPageEnd = (index: number): boolean => STEPS[index]?.page !== STEPS[index + 1]?.page

/** Page à ouvrir pour cette étape ; `null` : visible sur toutes. */
export function routeOf(step: Step): Route | null {
  if (step.page === 'window') return null
  return step.section ? { page: step.page, section: step.section } : { page: step.page }
}

/** L'écran montre-t-il déjà la page de cette étape ? */
export function onRoute(step: Step, route: Route): boolean {
  const wanted = routeOf(step)
  if (!wanted) return true
  return wanted.page === route.page && (wanted.section ?? 'home') === (route.section ?? 'home')
}

/** Où commencer : par la fenêtre la toute première fois, ensuite par la page ouverte. */
export function entryStep(route: Route, first: boolean): number {
  if (first) return 0
  const home = (route.section ?? 'home') === 'home'
  return STEPS.findIndex((s) => s.page === route.page && (home || s.section === route.section))
}
