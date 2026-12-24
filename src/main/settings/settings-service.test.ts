import { expect, test } from 'vitest'
import { RouterRepository } from '../routers/router-repository'
import { migratedDb } from '../testing/db'
import { SettingsService } from './settings-service'

test('valeurs par défaut : nom et devise à demander', () => {
  expect(new SettingsService(migratedDb()).get()).toEqual({
    mica: true,
    businessName: '',
    currency: '',
    theme: 'system',
    ticketContact: '',
    seenVersion: ''
  })
})

test('un changement est conservé', () => {
  const db = migratedDb()
  new SettingsService(db).set({ mica: false, businessName: 'Cyber Soa', currency: 'FCFA' })
  expect(new SettingsService(db).get()).toEqual({
    mica: false, businessName: 'Cyber Soa', currency: 'FCFA', theme: 'system', ticketContact: '', seenVersion: ''
  })
})

test('thème : choix conservé, valeur inconnue ramenée à Système', () => {
  const db = migratedDb()
  const settings = new SettingsService(db)
  expect(settings.set({ theme: 'dark' }).theme).toBe('dark')
  expect(new SettingsService(db).get().theme).toBe('dark')
  db.prepare("update settings set value = '\"bleu\"' where key = 'theme'").run()
  expect(settings.get().theme).toBe('system')
})

test('nouvelle devise : les routeurs qui avaient l’ancienne suivent, les autres non', () => {
  const db = migratedDb()
  const settings = new SettingsService(db)
  const routers = new RouterRepository(db)
  settings.set({ currency: 'Fcfa' })
  const base = { host: '10.0.0.1', port: 8728, useTls: false, username: 'a', passwordEnc: Buffer.from('x'), hotspotName: '' }
  routers.insert({ ...base, name: 'Centre', currency: 'Fcfa' })
  routers.insert({ ...base, name: 'Frontière', currency: '€' })
  settings.set({ currency: 'FCFA' })
  expect(routers.list().map((r) => [r.name, r.currency])).toEqual([['Centre', 'FCFA'], ['Frontière', '€']])
})

test('caisse ouverte : la devise ne change pas, le reste si', () => {
  const db = migratedDb()
  const settings = new SettingsService(db)
  settings.set({ currency: 'Ar', businessName: 'Cyber Soa' })
  db.exec("insert into cash_sessions(opened_at, opening_float, carried, after_sale_id) values ('2026-12-24T05:00:00.000Z', 0, 0, 0)")
  expect(() => settings.set({ currency: '€', businessName: 'Autre' })).toThrow(expect.objectContaining({ code: 'CURRENCY_LOCKED' }))
  expect(settings.get()).toMatchObject({ currency: 'Ar', businessName: 'Cyber Soa' })
  // La même devise, renvoyée avec un autre réglage, ne gêne pas.
  expect(settings.set({ currency: 'Ar', businessName: 'Autre' }).businessName).toBe('Autre')
})
