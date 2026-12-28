// Logo Tapakila : un ticket dans lequel le signal Wi-Fi est découpé. Tracés repris tels quels du kit du logo
// (TAPAKILA-logo/01-symbol, guide GUIDE-Tapakila.md), sur sa grille de 256 où le ticket occupe 216 × 176.

/** Le ticket seul, sans la marge de la grille : l'espace autour du logo est donné par la mise en page. */
export const LOGO_VIEWBOX = '20 40 216 176'
const TICKET_WIDTH = 216
const TICKET_HEIGHT = 176
const GRID = 256

/** Le kit compte les tailles sur la grille de 256 : trois arcs dès 32 px, version réduite à deux arcs en dessous. */
const FULL_FROM_GRID_PX = 32

/** Contour du ticket, sans le Wi-Fi. */
export const TICKET =
  'M48 40H208A28 28 0 0 1 236 68V101.47A5 5 0 0 1 231.93 106.38A22 22 0 0 0 231.93 149.62A5 5 0 0 1 236 154.53' +
  'V188A28 28 0 0 1 208 216H48A28 28 0 0 1 20 188V154.53A5 5 0 0 1 24.07 149.62A22 22 0 0 0 24.07 106.38' +
  'A5 5 0 0 1 20 101.47V68A28 28 0 0 1 48 40Z'

// Découpes du Wi-Fi (point, puis arcs). Version blanche : découpes élargies d'une unité de chaque côté, car le blanc
// sur fond sombre paraît plus gras qu'il n'est.
const WIFI = {
  full:
    'M114 182A14 14 0 1 0 142 182A14 14 0 1 0 114 182Z' +
    'M95.88 146.33A48 48 0 0 1 160.12 146.33A9 9 0 0 1 148.07 159.71A30 30 0 0 0 107.93 159.71A9 9 0 0 1 95.88 146.33Z' +
    'M73.13 121.06A82 82 0 0 1 182.87 121.06A9 9 0 0 1 170.82 134.44A64 64 0 0 0 85.18 134.44A9 9 0 0 1 73.13 121.06Z' +
    'M50.38 95.8A116 116 0 0 1 205.62 95.8A9 9 0 0 1 193.57 109.17A98 98 0 0 0 62.43 109.17A9 9 0 0 1 50.38 95.8Z',
  fullWhite:
    'M113 182A15 15 0 1 0 143 182A15 15 0 1 0 113 182Z' +
    'M95.21 145.59A49 49 0 0 1 160.79 145.59A10 10 0 0 1 147.4 160.45A29 29 0 0 0 108.6 160.45A10 10 0 0 1 95.21 145.59Z' +
    'M72.46 120.32A83 83 0 0 1 183.54 120.32A10 10 0 0 1 170.16 135.18A63 63 0 0 0 85.84 135.18A10 10 0 0 1 72.46 120.32Z' +
    'M49.71 95.05A117 117 0 0 1 206.29 95.05A10 10 0 0 1 192.91 109.91A97 97 0 0 0 63.09 109.91A10 10 0 0 1 49.71 95.05Z',
  small:
    'M109 175A19 19 0 1 0 147 175A19 19 0 1 0 109 175Z' +
    'M82.75 129.75A64 64 0 0 1 173.25 129.75A12 12 0 0 1 156.28 146.72A40 40 0 0 0 99.72 146.72A12 12 0 0 1 82.75 129.75Z' +
    'M50.93 97.93A109 109 0 0 1 205.07 97.93A12 12 0 0 1 188.1 114.9A85 85 0 0 0 67.9 114.9A12 12 0 0 1 50.93 97.93Z',
  smallWhite:
    'M108 175A20 20 0 1 0 148 175A20 20 0 1 0 108 175Z' +
    'M82.04 129.04A65 65 0 0 1 173.96 129.04A13 13 0 0 1 155.58 147.42A39 39 0 0 0 100.42 147.42A13 13 0 0 1 82.04 129.04Z' +
    'M50.22 97.22A110 110 0 0 1 205.78 97.22A13 13 0 0 1 187.4 115.6A84 84 0 0 0 68.6 115.6A13 13 0 0 1 50.22 97.22Z'
}

export interface LogoDrawing {
  /** Tracé à remplir avec `fill-rule="evenodd"` (les découpes sont de vrais trous). */
  d: string
  fill: string
}

/** Largeur du ticket pour une hauteur donnée, en pixels. */
export function logoWidth(height: number): number {
  return Math.round((height * TICKET_WIDTH) / TICKET_HEIGHT)
}

/** Tracé à afficher pour un ticket de `height` px de haut : noir en thème clair, blanc en thème sombre. */
export function logoDrawing(height: number, dark: boolean): LogoDrawing {
  const full = (height * GRID) / TICKET_HEIGHT >= FULL_FROM_GRID_PX
  const wifi = full ? (dark ? WIFI.fullWhite : WIFI.full) : dark ? WIFI.smallWhite : WIFI.small
  return { d: TICKET + wifi, fill: dark ? '#FFFFFF' : '#000000' }
}
