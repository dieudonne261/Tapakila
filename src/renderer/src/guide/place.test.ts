import { expect, test } from 'vitest'
import { panelPlace, zoneOf } from './place'

const view = { width: 1280, height: 760 }
const panel = { width: 420, height: 240 }
const at = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

test('le panneau se pose en bas à droite, sauf s’il cache le composant expliqué', () => {
  const bottomRight = { x: 1280 - 420 - 16, y: 760 - 240 - 16 }
  expect(panelPlace(null, panel, view)).toEqual(bottomRight)
  expect(panelPlace(at(20, 100, 200, 40), panel, view)).toEqual(bottomRight)
  // Composant en bas à droite : en bas à gauche.
  expect(panelPlace(at(1000, 600, 100, 40), panel, view)).toEqual({ x: 16, y: bottomRight.y })
  // Bande sur toute la largeur du bas : en haut, sous la barre de titre.
  expect(panelPlace(at(0, 560, 1280, 200), panel, view)).toEqual({ x: bottomRight.x, y: 64 })
})

test('une page entière ne fait pas sauter le panneau dans un autre coin', () => {
  expect(panelPlace(at(260, 48, 1012, 704), panel, view)).toEqual({ x: 844, y: 504 })
})

test('petite fenêtre : le panneau reste entièrement visible', () => {
  const small = { width: 1024, height: 640 }
  for (const target of [null, at(0, 0, 1024, 640), at(900, 580, 100, 40), at(0, 400, 1024, 240)]) {
    const { x, y } = panelPlace(target, panel, small)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(x + panel.width).toBeLessThanOrEqual(small.width)
    expect(y + panel.height).toBeLessThanOrEqual(small.height)
  }
})

test('plusieurs champs voisins forment une seule zone, coupée au bord de la page', () => {
  const page = at(260, 48, 1012, 704)
  expect(zoneOf([at(300, 100, 50, 20), at(400, 90, 50, 40)], page)).toEqual(at(300, 90, 150, 40))
  // Liste qui a défilé : elle ne s'éclaire pas par-dessus la barre de titre.
  expect(zoneOf([at(305, -20, 900, 5000)], page)).toEqual(at(305, 48, 900, 704))
  expect(zoneOf([], page)).toBeNull()
  // Entièrement hors de la page : rien à éclairer.
  expect(zoneOf([at(300, 900, 50, 20)], page)).toBeNull()
})
