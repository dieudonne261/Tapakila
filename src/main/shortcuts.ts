// Raccourcis traités par le processus principal (avant la page), comme dans les applications Windows.

/** Touche reçue par `before-input-event` (sous-ensemble d'Electron.Input). */
export interface KeyInput {
  type: string
  key: string
  control: boolean
  shift: boolean
  alt: boolean
  meta: boolean
  isAutoRepeat: boolean
}

/** F11 seule, à l'appui : bascule le plein écran. */
export function isFullScreenToggle(input: KeyInput): boolean {
  return (
    input.type === 'keyDown' &&
    input.key === 'F11' &&
    !input.isAutoRepeat &&
    !input.control &&
    !input.shift &&
    !input.alt &&
    !input.meta
  )
}
