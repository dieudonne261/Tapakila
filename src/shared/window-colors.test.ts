import { expect, test } from 'vitest'
import { windowColors } from './window-colors'

test.each([
  [false, true, { overlay: '#00000000', symbol: '#000000', background: '#00000000' }],
  [true, true, { overlay: '#00000000', symbol: '#ffffff', background: '#00000000' }],
  [false, false, { overlay: '#00000000', symbol: '#000000', background: '#f3f3f3' }],
  [true, false, { overlay: '#00000000', symbol: '#ffffff', background: '#1c1c1e' }]
])('windowColors(dark=%s, mica=%s)', (dark, mica, expected) => {
  expect(windowColors(dark, mica)).toEqual(expected)
})
