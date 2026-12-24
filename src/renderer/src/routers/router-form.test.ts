import { expect, test } from 'vitest'
import type { RouterView } from '../../../shared/api'
import { emptyForm, formFromView, lastSeenText, pickRouter, testInput, validateForm, withTls } from './router-form'

const view: RouterView = {
  id: 4,
  name: 'Cyber 1',
  host: '192.168.88.1',
  port: 8729,
  useTls: true,
  username: 'api',
  hotspotName: 'Dede WiFi',
  currency: 'Ar',
  createdAt: '2026-12-13T08:00:00.000Z',
  updatedAt: '2026-12-13T08:00:00.000Z'
}

test('formulaire vide : port 8728, devise du commerce, utilisateur admin, mot de passe à saisir', () => {
  expect(emptyForm('Ar')).toEqual({
    name: '',
    host: '',
    port: '8728',
    portEdited: false,
    useTls: false,
    username: 'admin',
    password: '',
    changePassword: true,
    hotspotName: '',
    currency: 'Ar'
  })
})

test('formulaire de modification : mot de passe inchangé par défaut', () => {
  expect(formFromView(view)).toMatchObject({ name: 'Cyber 1', port: '8729', useTls: true, password: '', changePassword: false })
})

test('SSL bascule le port tant que le gérant ne l’a pas modifié', () => {
  const on = withTls(emptyForm('Ar'), true)
  expect(on.port).toBe('8729')
  expect(withTls(on, false).port).toBe('8728')
  const custom = { ...emptyForm('Ar'), port: '9000', portEdited: true }
  expect(withTls(custom, true).port).toBe('9000')
})

test('validation : valeurs nettoyées, prêtes à envoyer', () => {
  const res = validateForm({ ...emptyForm('Ar'), name: ' Test ', host: ' 127.0.0.1 ', password: '' }, null)
  expect(res.errors).toEqual({})
  expect(res.input).toEqual({
    name: 'Test',
    host: '127.0.0.1',
    port: 8728,
    useTls: false,
    username: 'admin',
    password: '',
    hotspotName: '',
    currency: 'Ar'
  })
})

test('validation : un message par champ fautif', () => {
  const res = validateForm({ ...emptyForm('Ar'), name: '', host: 'routeur principal', port: '70000', currency: '' }, null)
  expect(res.input).toBeNull()
  expect(res.errors).toEqual({
    name: 'Entre 1 et 40 caractères.',
    host: "Adresse IP ou nom d'hôte, sans espace.",
    port: 'Nombre entre 1 et 65535.',
    currency: 'Entre 1 et 8 caractères.'
  })
  expect(validateForm({ ...emptyForm('Ar'), name: 'a', host: 'h', port: '' }, null).errors).toEqual({
    port: 'Nombre entre 1 et 65535.'
  })
  expect(validateForm({ ...emptyForm('Ar'), name: 'a', host: 'h', port: '87.5' }, null).errors).toHaveProperty('port')
})

test('validation en modification : password null si le mot de passe ne change pas', () => {
  expect(validateForm(formFromView(view), 4).input).toMatchObject({ id: 4, password: null })
  expect(validateForm({ ...formFromView(view), changePassword: true, password: 'neuf' }, 4).input).toMatchObject({
    id: 4,
    password: 'neuf'
  })
})

test('test de connexion : mot de passe enregistré ou saisi', () => {
  expect(testInput(formFromView(view), 4)).toEqual({
    id: 4,
    host: '192.168.88.1',
    port: 8729,
    useTls: true,
    username: 'api',
    password: null
  })
  expect(testInput({ ...emptyForm('Ar'), host: '10.0.0.1', password: 'x' }, null)).toMatchObject({ id: null, password: 'x' })
  expect(testInput({ ...emptyForm('Ar'), host: 'mauvais hôte' }, null)).toBeNull()
})

test('choix du routeur : celui gardé, sinon le premier', () => {
  const list = [view, { ...view, id: 9, name: 'Autre' }]
  expect(pickRouter(list, 9)).toBe(9)
  expect(pickRouter(list, 3)).toBe(4)
  expect(pickRouter(list, null)).toBe(4)
  expect(pickRouter([], 4)).toBeNull()
})

test('dernière réponse', () => {
  const now = Date.parse('2026-12-13T08:10:00.000Z')
  expect(lastSeenText(null, now)).toBe('jamais')
  expect(lastSeenText('2026-12-13T08:09:57.000Z', now)).toBe('il y a 3 s')
  expect(lastSeenText('2026-12-13T08:10:02.000Z', now)).toBe('il y a 0 s')
  expect(lastSeenText('2026-12-13T08:05:00.000Z', now)).toBe('il y a 5 min')
  expect(lastSeenText('2026-12-13T05:00:00.000Z', now)).toBe('il y a 3 h')
})
