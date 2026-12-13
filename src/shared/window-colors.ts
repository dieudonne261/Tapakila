/** Hauteur de la barre de titre (40 px : menus et sélecteur de routeur, comme la barre de titre de VS Code). */
export const TITLE_BAR_HEIGHT = 40

export interface WindowColors {
  /** Fond de la zone des boutons natifs (titleBarOverlay.color). */
  overlay: string
  /** Couleur des symboles réduire / agrandir / fermer. */
  symbol: string
  /** Fond de la fenêtre et de la coquille de l'interface. */
  background: string
}

/** Couleurs de la fenêtre : fond transparent sur Mica, uni sinon (Windows 10 ou Mica désactivé). */
export function windowColors(dark: boolean, micaActive: boolean): WindowColors {
  const symbol = dark ? '#ffffff' : '#000000'
  if (micaActive) return { overlay: '#00000000', symbol, background: '#00000000' }
  const solid = dark ? '#202020' : '#f3f3f3'
  // Zone des boutons natifs transparente : la barre de titre dessinée par l'interface passe dessous, sur toute la largeur.
  return { overlay: '#00000000', symbol, background: solid }
}
