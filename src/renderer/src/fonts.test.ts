import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { FONT, FONT_DISPLAY } from './fonts'

describe('police de l’interface', () => {
  it('Aptos si disponible, puis Google Sans, puis Segoe UI', () => {
    for (const stack of [FONT, FONT_DISPLAY]) {
      expect(stack.startsWith('"Aptos", "Google Sans Variable", ')).toBe(true)
      expect(stack).toContain('"Segoe UI"')
      expect(stack.endsWith('sans-serif')).toBe(true)
    }
  })

  it('police intégrée sous licence libre, utilisable dans un logiciel vendu (SIL OFL 1.1)', () => {
    const pkg = JSON.parse(
      readFileSync(
        fileURLToPath(new URL('../../../node_modules/@fontsource-variable/google-sans/package.json', import.meta.url)),
        'utf8'
      )
    ) as { license: string }
    expect(pkg.license).toBe('OFL-1.1')
  })
})
