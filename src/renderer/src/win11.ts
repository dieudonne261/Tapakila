// Couleurs et coins du poste de travail, absents de Fluent UI React. Fond de fenêtre uni (ou Mica), panneaux
// flottants arrondis posés dessus : menu latéral, cartes, dialogues. Voir docs/design/interface-windows11.md.

const LIGHT = {
  // Fond de la fenêtre (barre de titre, barre d'état, autour des panneaux) : légèrement transparent pour Mica.
  '--win-canvas': '#EEF0F3E6',
  // Panneaux flottants : menu latéral, cartes.
  '--win-panel': '#FFFFFF',
  '--win-border': '#E1E4E8',
  '--win-card': '#FFFFFF',
  '--win-card-hover': '#F6F7F9',
  '--win-card-pressed': '#F0F2F5',
  '--win-card-stroke': '#E1E4E8',
  '--win-item-hover': '#0000000A',
  '--win-item-selected': '#00000012',
  '--win-subtle': '#0000000A',
  '--win-divider': '#ECEEF1',
  '--win-text-secondary': '#5F6368',
  '--win-success': '#0F7B0F',
  '--win-caution': '#9D5D00',
  '--win-critical': '#C42B1C',
  '--win-scrollbar': '#00000059',
  '--win-shadow': '0 1px 2px #0000000D',
  '--win-logo-filter': 'none'
}

const DARK: typeof LIGHT = {
  '--win-canvas': '#121316E6',
  '--win-panel': '#18191D',
  '--win-border': '#26282D',
  '--win-card': '#1A1B1F',
  '--win-card-hover': '#202126',
  '--win-card-pressed': '#17181B',
  '--win-card-stroke': '#26282D',
  '--win-item-hover': '#FFFFFF0D',
  '--win-item-selected': '#FFFFFF17',
  '--win-subtle': '#FFFFFF0D',
  '--win-divider': '#24262B',
  '--win-text-secondary': '#9A9CA3',
  '--win-success': '#6CCB5F',
  '--win-caution': '#FCE100',
  '--win-critical': '#FF99A4',
  '--win-scrollbar': '#FFFFFF59',
  '--win-shadow': '0 1px 2px #00000040',
  // Logo noir de Dede Services : passé en blanc sur fond sombre.
  '--win-logo-filter': 'invert(1)'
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
  textSecondary: 'var(--win-text-secondary)',
  success: 'var(--win-success)',
  caution: 'var(--win-caution)',
  critical: 'var(--win-critical)',
  shadow: 'var(--win-shadow)',
  logoFilter: 'var(--win-logo-filter)',
  // Coins, du plus petit au plus grand : plus la surface est grande, plus le coin est rond.
  /** Boutons, champs, éléments du menu, pastilles d'icône. */
  radiusControl: '8px',
  /** Cartes (tableau de bord, réglages). */
  radiusCard: '12px',
  /** Panneaux flottants (menu latéral) et dialogues. */
  radiusPanel: '16px',
  /** Écart entre les panneaux et le bord de la fenêtre. */
  gutter: '8px',
  fontDisplay: '"Segoe UI Variable Display", "Segoe UI", sans-serif'
} as const
