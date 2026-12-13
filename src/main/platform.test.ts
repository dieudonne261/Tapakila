import { expect, test } from 'vitest'
import { supportsMica } from './platform'

test.each([
  ['win32', '10.0.19045', false],
  ['win32', '10.0.22000', false],
  ['win32', '10.0.22621', true],
  ['win32', '10.0.26100', true],
  ['linux', '6.1.0', false]
])('supportsMica(%s, %s) = %s', (platform, release, expected) => {
  expect(supportsMica(platform, release)).toBe(expected)
})
