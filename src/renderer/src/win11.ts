// Ressources de thème de Windows 11 (WinUI 3) absentes de Fluent UI React : couches, cartes, états.
// Voir docs/design/interface-windows11.md.

const LIGHT = {
  '--win-layer': '#FFFFFF80',
  '--win-layer-stroke': '#0000000F',
  '--win-card': '#FFFFFFB3',
  '--win-card-hover': '#F9F9F980',
  '--win-card-pressed': '#F9F9F94D',
  '--win-card-stroke': '#0000000F',
  '--win-subtle': '#0000000A',
  '--win-divider': '#0000000F',
  '--win-text-secondary': '#0000009E',
  '--win-success': '#0F7B0F',
  '--win-caution': '#9D5D00',
  '--win-critical': '#C42B1C',
  '--win-scrollbar': '#00000072',
  '--win-logo-filter': 'none'
}

const DARK: typeof LIGHT = {
  '--win-layer': '#3A3A3A4C',
  '--win-layer-stroke': '#0000001A',
  '--win-card': '#FFFFFF0D',
  '--win-card-hover': '#FFFFFF15',
  '--win-card-pressed': '#FFFFFF08',
  '--win-card-stroke': '#0000001A',
  '--win-subtle': '#FFFFFF0F',
  '--win-divider': '#FFFFFF15',
  '--win-text-secondary': '#FFFFFFC5',
  '--win-success': '#6CCB5F',
  '--win-caution': '#FCE100',
  '--win-critical': '#FF99A4',
  '--win-scrollbar': '#FFFFFF8B',
  // Logo noir de Dede Services : passé en blanc sur fond sombre.
  '--win-logo-filter': 'invert(1)'
}

/** Pose les variables CSS du thème de Windows (clair ou sombre) sur `el`. */
export function applyWin11Vars(el: HTMLElement, dark: boolean): void {
  for (const [name, value] of Object.entries(dark ? DARK : LIGHT)) el.style.setProperty(name, value)
}

/** Références aux variables, pour `makeStyles`. */
export const win = {
  layer: 'var(--win-layer)',
  layerStroke: 'var(--win-layer-stroke)',
  card: 'var(--win-card)',
  cardHover: 'var(--win-card-hover)',
  cardPressed: 'var(--win-card-pressed)',
  cardStroke: 'var(--win-card-stroke)',
  subtle: 'var(--win-subtle)',
  divider: 'var(--win-divider)',
  textSecondary: 'var(--win-text-secondary)',
  success: 'var(--win-success)',
  caution: 'var(--win-caution)',
  critical: 'var(--win-critical)',
  logoFilter: 'var(--win-logo-filter)',
  /** Coin des contrôles et cartes de réglage. */
  radiusControl: '4px',
  /** Coin des grandes surfaces (couche de contenu, cartes du tableau de bord, dialogues). */
  radiusOverlay: '8px',
  fontDisplay: '"Segoe UI Variable Display", "Segoe UI", sans-serif'
} as const
