import { expect, test } from 'vitest'
import { glide, isStill, still } from './glide'

const at = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })
const from = at(0, 0, 200, 40)
const to = at(1000, 600, 32, 32)

/** Positions successives, image par image. */
function path(step: number, count: number) {
  let motion = still(from)
  return Array.from({ length: count }, () => (motion = glide(motion, to, step)))
}

test('la lumière arrive en un tiers de seconde environ, sans jamais dépasser sa cible', () => {
  const steps = path(1 / 60, 60)
  for (const { at: zone } of steps) {
    expect(zone.x).toBeLessThanOrEqual(1000)
    expect(zone.width).toBeGreaterThanOrEqual(32)
  }
  expect(steps[19]!.at.x).toBeGreaterThan(950)
  expect(isStill(steps[59]!, to)).toBe(true)
})

test('départ en douceur : la première image ne fait pas un bond', () => {
  expect(path(1 / 60, 1)[0]!.at.x).toBeLessThan(60)
})

test('même trajet à 30, 60 ou 144 images par seconde', () => {
  const after = (fps: number) => path(1 / fps, fps / 6).at(-1)!.at.x
  expect(after(30)).toBeCloseTo(after(60), 3)
  expect(after(144)).toBeCloseTo(after(60), 3)
})

test('cible changée en route : la vitesse est gardée, pas d’arrêt net', () => {
  const moving = path(1 / 60, 6).at(-1)!
  const turned = glide(moving, at(0, 600, 32, 32), 1 / 60)
  // Elle continue un instant sur sa lancée avant de revenir.
  expect(turned.at.x).toBeGreaterThan(moving.at.x)
  let motion = turned
  for (let i = 0; i < 90; i++) motion = glide(motion, at(0, 600, 32, 32), 1 / 60)
  expect(isStill(motion, at(0, 600, 32, 32))).toBe(true)
})

test('après une longue pause (fenêtre cachée), elle est simplement arrivée', () => {
  const { at: zone } = glide(still(from), to, 30)
  expect(zone.x).toBeCloseTo(1000, 5)
  expect(zone.height).toBeCloseTo(32, 5)
})
