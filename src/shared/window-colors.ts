/** Hauteur de la barre de titre (48 px : barre qui porte des contrôles, comme le Microsoft Store). */
export const TITLE_BAR_HEIGHT = 48

export interface WindowColors {
  /** Fond de la zone des boutons natifs (titleBarOverlay.color). */
  overlay: string
  /** Couleur des symboles réduire / agrandir / fermer. */
  symbol: string
  /** Fond de la fenêtre et de la coquille de l'interface. */
  background: string
}

/** Couleurs de la fenêtre : transparentes sur Mica, unies sinon (Windows 10 ou Mica désactivé). */
export function windowColors(dark: boolean, micaActive: boolean): WindowColors {
  const symbol = dark ? '#ffffff' : '#000000'
  if (micaActive) return { overlay: '#00000000', symbol, background: '#00000000' }
  const solid = dark ? '#202020' : '#f3f3f3'
  return { overlay: solid, symbol, background: solid }
}
