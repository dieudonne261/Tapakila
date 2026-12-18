import { expect, test } from 'vitest'
import { isFullScreenToggle } from './shortcuts'

const key = (
  k: string,
  mods: Partial<Record<'control' | 'shift' | 'alt' | 'meta', boolean>> = {},
  type = 'keyDown'
) => ({
  type,
  key: k,
  control: false,
  shift: false,
  alt: false,
  meta: false,
  isAutoRepeat: false,
  ...mods
})

test('F11 seule, à l’appui, bascule le plein écran', () => {
  expect(isFullScreenToggle(key('F11'))).toBe(true)
})

test('pas de bascule au relâchement, en répétition ou avec une touche de modification', () => {
  expect(isFullScreenToggle(key('F11', {}, 'keyUp'))).toBe(false)
  expect(isFullScreenToggle({ ...key('F11'), isAutoRepeat: true })).toBe(false)
  expect(isFullScreenToggle(key('F11', { control: true }))).toBe(false)
  expect(isFullScreenToggle(key('F10'))).toBe(false)
})
