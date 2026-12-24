import { priceText, validityText } from '../../../shared/format'
import { expect, test } from 'vitest'
import type { ProfileView } from '../../../shared/api'
import {
  emptyProfileForm,
  profileFormFromView,
  validateProfile,
  type ProfileFormValues
} from './profile-form'

const view: ProfileView = {
  id: '*2', name: '1-Jour', rateLimit: '1M/2M', sharedUsers: 1, expire: 'remove', validity: '1d', price: 1500,
  lockMac: false, isDefault: false, script: 'mikhmon', monitored: true
}
const check = (patch: Partial<ProfileFormValues>) => validateProfile({ ...profileFormFromView(view), ...patch })

test('un profil ouvert puis enregistré sans changement reste identique', () => {
  const { id, isDefault, script, monitored, ...input } = view
  expect(validateProfile(profileFormFromView(view)).input).toEqual(input)
})

test('formulaire vide : seuls le nom et le prix manquent', () => {
  expect(Object.keys(validateProfile(emptyProfileForm()).errors).sort()).toEqual(['name', 'price'])
})

test('débit : écriture corrigée, un seul sens refusé, vide accepté', () => {
  expect(check({ up: '512K', down: '2 m' }).input?.rateLimit).toBe('512k/2M')
  expect(check({ up: '', down: '' }).input?.rateLimit).toBe('')
  expect(check({ up: '1M', down: '' }).errors).toHaveProperty('rateLimit')
  expect(check({ up: 'vite' }).errors).toHaveProperty('rateLimit')
})

test('débit avancé conservé tel quel', () => {
  const rateLimit = '1M/2M 2M/4M 1M/2M 10/10 8'
  const form = profileFormFromView({ ...view, rateLimit })
  expect(form.advancedRate).toBe(rateLimit)
  expect(validateProfile(form).input?.rateLimit).toBe(rateLimit)
})

test('validité : unité la plus lisible, zéro et vide refusés', () => {
  expect(profileFormFromView({ ...view, validity: '1w' })).toMatchObject({ validity: '7', unit: 'd' })
  expect(profileFormFromView({ ...view, validity: '1h30m' })).toMatchObject({ validity: '90', unit: 'm' })
  expect(check({ validity: '12', unit: 'h' }).input?.validity).toBe('12h')
  for (const validity of ['', '0', '1,5', '-1']) expect(check({ validity }).errors).toHaveProperty('validity')
  expect(check({ validity: '', expire: 'none' }).input?.validity).toBe('')
})

test('prix avec espaces, zéro permis, texte refusé', () => {
  expect(check({ price: '1 500' }).input?.price).toBe(1500)
  expect(check({ price: '0' }).input?.price).toBe(0)
  for (const price of ['', '-5', '12 Ar']) expect(check({ price }).errors).toHaveProperty('price')
})

test('appareils : vide = illimité', () => {
  expect(check({ sharedUsers: '' }).input?.sharedUsers).toBeNull()
  for (const sharedUsers of ['0', '1.5', 'x']) expect(check({ sharedUsers }).errors).toHaveProperty('sharedUsers')
})

test('textes des colonnes', () => {
  expect(validityText('30d')).toBe('30 j')
  expect(validityText('1h')).toBe('1 h')
  expect(validityText('bizarre')).toBe('bizarre')
  expect(priceText(1500, 'Ar').replace(/\s/g, ' ')).toBe('1 500 Ar')
  expect(priceText(null, 'Ar')).toBe(validityText(''))
})
