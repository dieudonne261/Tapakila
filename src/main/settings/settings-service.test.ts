import { expect, test } from 'vitest'
import { migratedDb } from '../testing/db'
import { SettingsService } from './settings-service'

test('valeurs par défaut', () => {
  expect(new SettingsService(migratedDb()).get()).toEqual({ mica: true, businessName: 'Dede Services' })
})

test('un changement est conservé', () => {
  const db = migratedDb()
  new SettingsService(db).set({ mica: false })
  expect(new SettingsService(db).get()).toEqual({ mica: false, businessName: 'Dede Services' })
})
