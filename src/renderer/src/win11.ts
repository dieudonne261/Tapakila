// Couleurs du poste de travail, absentes de Fluent UI React. Disposition et bordures reprises de VS Code
// (thèmes « Dark Modern » et « Light Modern »), sur Mica quand il est actif. Voir docs/design/interface-windows11.md.

const LIGHT = {
  // Barre de titre, menu latéral, barre d'état : légèrement transparents pour laisser passer Mica.
  '--win-chrome': '#F8F8F8D9',
  // Zone de travail (pages) : opaque.
  '--win-editor': '#FFFFFF',
  '--win-border': '#E5E5E5',
  '--win-card': '#F8F8F8',
  '--win-card-hover': '#F0F0F0',
  '--win-card-pressed': '#EAEAEA',
  '--win-card-stroke': '#E5E5E5',
  '--win-item-hover': '#0000000F',
  '--win-item-selected': '#0000001A',
  '--win-indicator': '#000000',
  '--win-subtle': '#0000000A',
  '--win-divider': '#E5E5E5',
  '--win-text-secondary': '#616161',
  '--win-success': '#0F7B0F',
  '--win-caution': '#9D5D00',
  '--win-critical': '#C42B1C',
  '--win-scrollbar': '#00000072',
  '--win-logo-filter': 'none'
}

const DARK: typeof LIGHT = {
  '--win-chrome': '#181818D9',
  '--win-editor': '#1F1F1F',
  '--win-border': '#2B2B2B',
  '--win-card': '#252526',
  '--win-card-hover': '#2A2D2E',
  '--win-card-pressed': '#232323',
  '--win-card-stroke': '#2B2B2B',
  '--win-item-hover': '#FFFFFF14',
  '--win-item-selected': '#FFFFFF1F',
  '--win-indicator': '#FFFFFF',
  '--win-subtle': '#FFFFFF0F',
  '--win-divider': '#2B2B2B',
  '--win-text-secondary': '#9D9D9D',
  '--win-success': '#6CCB5F',
  '--win-caution': '#FCE100',
  '--win-critical': '#FF99A4',
  '--win-scrollbar': '#FFFFFF8B',
  // Logo noir de Dede Services : passé en blanc sur fond sombre.
  '--win-logo-filter': 'invert(1)'
}

/** Pose les variables CSS du thème (clair ou sombre) sur `el`. */
export function applyWin11Vars(el: HTMLElement, dark: boolean): void {
  for (const [name, value] of Object.entries(dark ? DARK : LIGHT)) el.style.setProperty(name, value)
}

/** Références aux variables, pour `makeStyles`. */
export const win = {
  chrome: 'var(--win-chrome)',
  editor: 'var(--win-editor)',
  border: 'var(--win-border)',
  card: 'var(--win-card)',
  cardHover: 'var(--win-card-hover)',
  cardPressed: 'var(--win-card-pressed)',
  cardStroke: 'var(--win-card-stroke)',
  itemHover: 'var(--win-item-hover)',
  itemSelected: 'var(--win-item-selected)',
  indicator: 'var(--win-indicator)',
  subtle: 'var(--win-subtle)',
  divider: 'var(--win-divider)',
  textSecondary: 'var(--win-text-secondary)',
  success: 'var(--win-success)',
  caution: 'var(--win-caution)',
  critical: 'var(--win-critical)',
  logoFilter: 'var(--win-logo-filter)',
  /** Coin des contrôles et des cartes. */
  radiusControl: '4px',
  /** Coin des grandes surfaces (cartes du tableau de bord, dialogues). */
  radiusOverlay: '6px',
  fontDisplay: '"Segoe UI Variable Display", "Segoe UI", sans-serif'
} as const
