import { describe, expect, it } from 'vitest'
import { aptosFaces } from './aptos'

describe('police Aptos facultative', () => {
  it('aucun fichier : rien à déclarer, Google Sans prend le relais', () => {
    expect(aptosFaces({})).toEqual([])
  })

  it('associe chaque fichier à sa graisse et ignore les autres', () => {
    expect(
      aptosFaces({
        './assets/fonts/aptos-bold.ttf': '/b.ttf',
        './assets/fonts/aptos-light.ttf': '/l.ttf',
        './assets/fonts/aptos-semibold.ttf': '/s.ttf',
        './assets/fonts/aptos.ttf': '/r.ttf'
      })
    ).toEqual([
      { weight: '700', url: '/b.ttf' },
      { weight: '600', url: '/s.ttf' },
      { weight: '400', url: '/r.ttf' }
    ])
  })
})
