import { describe, expect, it } from 'vitest'
import { LOGO_VIEWBOX, logoDrawing, logoWidth } from './tapakila-logo'

// Sous-chemins : le ticket, le point, puis un par arc du Wi-Fi.
const arcs = (d: string): number => d.split('Z').length - 1 - 2

describe('logo Tapakila', () => {
  it('cadre le ticket seul (216 × 176 sur la grille de 256)', () => {
    expect(LOGO_VIEWBOX).toBe('20 40 216 176')
    expect(logoWidth(176)).toBe(216)
    expect(logoWidth(22)).toBe(27)
  })

  it('trois arcs à partir de 22 px de haut (32 px sur la grille du kit), deux arcs plus épais en dessous', () => {
    expect(arcs(logoDrawing(22, false).d)).toBe(3)
    expect(arcs(logoDrawing(56, true).d)).toBe(3)
    expect(arcs(logoDrawing(21, false).d)).toBe(2)
    expect(arcs(logoDrawing(16, true).d)).toBe(2)
  })

  it('noir en thème clair ; en thème sombre, blanc avec les découpes élargies du kit', () => {
    for (const height of [16, 48]) {
      const light = logoDrawing(height, false)
      const dark = logoDrawing(height, true)
      expect(light.fill).toBe('#000000')
      expect(dark.fill).toBe('#FFFFFF')
      expect(dark.d).not.toBe(light.d)
      // Même ticket : seules les découpes du Wi-Fi changent.
      expect(dark.d.slice(0, dark.d.indexOf('Z') + 1)).toBe(light.d.slice(0, light.d.indexOf('Z') + 1))
    }
    // Point du Wi-Fi : rayon 14 en noir, 15 en blanc.
    expect(logoDrawing(48, false).d).toContain('A14 14')
    expect(logoDrawing(48, true).d).toContain('A15 15')
  })
})
