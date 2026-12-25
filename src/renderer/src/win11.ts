import { FONT_DISPLAY } from './fonts'

// Couleurs et coins du poste de travail, absents de Fluent UI React. Fond de fenêtre uni (ou Mica) portant la barre
// de titre et le menu latéral ; à droite, un grand panneau arrondi porte les pages. Voir docs/design/interface-windows11.md.

const LIGHT = {
  // Fond de la fenêtre (barre de titre, menu latéral, barre d'état) : légèrement transparent pour Mica.
  '--win-canvas': '#F3F3F3E6',
  // Grand panneau des pages.
  '--win-panel': '#FFFFFF',
  '--win-border': '#E3E3E3',
  '--win-card': '#FFFFFF',
  '--win-card-hover': '#F7F7F7',
  '--win-card-pressed': '#F1F1F1',
  '--win-card-stroke': '#E3E3E3',
  '--win-item-hover': '#0000000A',
  '--win-item-selected': '#00000012',
  '--win-subtle': '#0000000A',
  '--win-divider': '#EBEBEB',
  '--win-track': '#E6E6E6',
  '--win-text-secondary': '#5C5C5C',
  // Courbes : paire vérifiée pour les daltoniens sur le fond des cartes.
  '--win-series-1': '#257DE0',
  '--win-series-2': '#F47230',
  '--win-success': '#0F7B0F',
  '--win-caution': '#9D5D00',
  '--win-critical': '#C42B1C',
  '--win-scrollbar': '#00000059',
  '--win-shadow': 'none',
  // Seule ombre de l'interface : le panneau du guide vocal, posé par-dessus tout le reste.
  '--win-shadow-float': '0 1px 2px rgba(0, 0, 0, 0.08), 0 8px 24px rgba(0, 0, 0, 0.14)'
}

const DARK: typeof LIGHT = {
  '--win-canvas': '#1C1C1EE6',
  '--win-panel': '#232326',
  '--win-border': '#333338',
  '--win-card': '#232326',
  '--win-card-hover': '#2A2A2E',
  '--win-card-pressed': '#202023',
  '--win-card-stroke': '#333338',
  '--win-item-hover': '#FFFFFF0D',
  '--win-item-selected': '#FFFFFF17',
  '--win-subtle': '#FFFFFF0D',
  '--win-divider': '#2E2E33',
  '--win-track': '#3A3A3F',
  '--win-text-secondary': '#A3A3A8',
  '--win-series-1': '#338CED',
  '--win-series-2': '#E76624',
  '--win-success': '#6CCB5F',
  '--win-caution': '#FCE100',
  '--win-critical': '#FF99A4',
  '--win-scrollbar': '#FFFFFF59',
  '--win-shadow': 'none',
  // Sur fond sombre, l'ombre se voit à peine : un trait fin dessine le bord.
  '--win-shadow-float': '0 0 0 1px #3D3D42, 0 8px 24px rgba(0, 0, 0, 0.45)'
}

/** Pose les variables CSS du thème (clair ou sombre) sur `el`. */
export function applyWin11Vars(el: HTMLElement, dark: boolean): void {
  for (const [name, value] of Object.entries(dark ? DARK : LIGHT)) el.style.setProperty(name, value)
}

/** Références aux variables, pour `makeStyles`. */
export const win = {
  canvas: 'var(--win-canvas)',
  panel: 'var(--win-panel)',
  border: 'var(--win-border)',
  card: 'var(--win-card)',
  cardHover: 'var(--win-card-hover)',
  cardPressed: 'var(--win-card-pressed)',
  cardStroke: 'var(--win-card-stroke)',
  itemHover: 'var(--win-item-hover)',
  itemSelected: 'var(--win-item-selected)',
  subtle: 'var(--win-subtle)',
  divider: 'var(--win-divider)',
  /** Fond des barres de progression. */
  track: 'var(--win-track)',
  textSecondary: 'var(--win-text-secondary)',
  /** Courbes d'un graphique, dans cet ordre. */
  series1: 'var(--win-series-1)',
  series2: 'var(--win-series-2)',
  success: 'var(--win-success)',
  caution: 'var(--win-caution)',
  critical: 'var(--win-critical)',
  shadow: 'var(--win-shadow)',
  shadowFloat: 'var(--win-shadow-float)',
  // Coins, du plus petit au plus grand : plus la surface est grande, plus le coin est rond.
  /** Boutons, champs, éléments du menu, pastilles d'icône. */
  radiusControl: '6px',
  /** Cartes (tableau de bord, réglages). */
  radiusCard: '10px',
  /** Grand panneau des pages, dialogues. */
  radiusPanel: '12px',
  /** Écart entre le grand panneau et le bord de la fenêtre. */
  gutter: '8px',
  fontDisplay: FONT_DISPLAY
} as const
