// Mouvement de la zone éclairée : un ressort amorti juste assez pour ne pas rebondir. Contrairement à une transition CSS,
// il garde sa vitesse quand la cible change en route : cliquer vite sur Suivant reste fluide.
import type { Zone } from './place'

export interface Motion {
  at: Zone
  /** Vitesse de chaque côté, en pixels par seconde. */
  speed: Zone
}

const SIDES = ['x', 'y', 'width', 'height'] as const
/** Raideur : la lumière arrive en un tiers de seconde environ. */
const PULL = 17

export const still = (at: Zone): Motion => ({ at, speed: { x: 0, y: 0, width: 0, height: 0 } })

/** Position après `seconds`, en allant vers `target`. Calcul exact : le trajet ne dépend pas du nombre d'images. */
export function glide(motion: Motion, target: Zone, seconds: number): Motion {
  const at = { ...motion.at }
  const speed = { ...motion.speed }
  const fade = Math.exp(-PULL * seconds)
  for (const side of SIDES) {
    const gap = motion.at[side] - target[side]
    const push = motion.speed[side] + PULL * gap
    at[side] = target[side] + (gap + push * seconds) * fade
    speed[side] = (push - PULL * (gap + push * seconds)) * fade
  }
  return { at, speed }
}

/** Arrivée : à moins d'un demi-pixel, presque sans vitesse. */
export const isStill = (motion: Motion, target: Zone): boolean =>
  SIDES.every((side) => Math.abs(motion.at[side] - target[side]) < 0.5 && Math.abs(motion.speed[side]) < 8)
