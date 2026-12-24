import { expect, test } from 'vitest'
import { migratedDb } from '../testing/db'
import { SettingsService } from './settings-service'

test('valeurs par défaut', () => {
  expect(new SettingsService(migratedDb()).get()).toEqual({
    mica: true,
    businessName: 'Dede Services',
    theme: 'system',
    ticketContact: ''
  })
})

test('un changement est conservé', () => {
  const db = migratedDb()
  new SettingsService(db).set({ mica: false })
  expect(new SettingsService(db).get()).toEqual({ mica: false, businessName: 'Dede Services', theme: 'system', ticketContact: '' })
})

test('thème : choix conservé, valeur inconnue ramenée à Système', () => {
  const db = migratedDb()
  const settings = new SettingsService(db)
  expect(settings.set({ theme: 'dark' }).theme).toBe('dark')
  expect(new SettingsService(db).get().theme).toBe('dark')
  db.prepare("update settings set value = '\"bleu\"' where key = 'theme'").run()
  expect(settings.get().theme).toBe('system')
})
