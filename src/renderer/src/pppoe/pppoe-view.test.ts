import { expect, test } from 'vitest'
import type { Subscriber, SubscriberState } from '../../../shared/api'
import {
  byState, checkPay, checkPppProfile, checkSubscriber, dateText, dueText, filterSubscribers, pppProfileForm, randomPassword, subscriberForm
} from './pppoe-view'

const TODAY = '2026-12-24'
const sub = (name: string, state: SubscriberState, dueOn: string | null = null): Subscriber => ({
  id: '*1', name, profile: '5M', address: '', connected: false, state,
  tracking: dueOn === null ? null : { id: 1, phone: '034 12', monthly: 50_000, dueOn, dueDay: Number(dueOn.slice(8)) }
})

test('ordre : le plus en retard d’abord, puis bientôt, à jour, sans suivi, suspendus, absents', () => {
  const list = [
    sub('absent', 'absent', '2026-01-01'), sub('suspendu', 'suspended', '2026-01-01'), sub('ok', 'ok', '2027-02-01'),
    sub('sans', 'untracked'), sub('bientot', 'soon', '2026-12-25'), sub('retard2', 'late', '2026-12-20'), sub('retard1', 'late', '2026-11-20')
  ]
  expect([...list].sort(byState).map((s) => s.name)).toEqual(['retard1', 'retard2', 'bientot', 'ok', 'sans', 'suspendu', 'absent'])
  expect(filterSubscribers(list, '3412', '').map((s) => s.name)).not.toContain('sans')
  expect(filterSubscribers(list, 'RETARD', 'late')).toHaveLength(2)
})

test('échéance en mots', () => {
  const text = (dueOn: string, state: SubscriberState = 'ok') => dueText(sub('x', state, dueOn), TODAY)
  expect([text('2026-12-23', 'late'), text('2026-12-20', 'late'), text(TODAY, 'soon'), text('2026-12-25', 'soon'), text('2026-12-27', 'soon')]).toEqual([
    'Retard d\'un jour', 'Retard de 4 jours', 'Aujourd\'hui', 'Demain', 'Dans 3 jours'
  ])
  expect(text('2026-01-01', 'suspended')).toBe('')
  expect(dateText('2027-01-05')).toBe('05/01/2027')
})

test('encaisser : montant proposé, date montrée, départ d’aujourd’hui si suspendu', () => {
  const late = sub('x', 'late', '2026-12-10')
  expect(checkPay(late, { months: '2', amount: null }, TODAY, 'Ar')).toMatchObject({
    amount: '100 000', dueOn: '2027-02-10', restart: false, input: { subscriberId: 1, months: 2, amount: 100_000, dueOn: '2027-02-10' }
  })
  expect(checkPay(late, { months: '1', amount: '40 000' }, TODAY, 'Ar').input).toMatchObject({ amount: 40_000 })
  expect(checkPay(sub('x', 'suspended', '2026-12-10'), { months: '1', amount: null }, TODAY, 'Ar')).toMatchObject({ dueOn: '2027-01-24', restart: true })
  for (const months of ['0', '13', '', '1,5']) expect(checkPay(late, { months, amount: null }, TODAY, 'Ar')).toMatchObject({ input: null, dueOn: null })
  expect(checkPay(late, { months: '1', amount: 'x' }, TODAY, 'Ar')).toMatchObject({ input: null, errors: { amount: expect.any(String) } })
})

test('abonnement en euros : centimes proposés et acceptés', () => {
  const client = sub('x', 'late', '2026-12-10')
  client.tracking!.monthly = 19.9
  expect(checkPay(client, { months: '3', amount: null }, TODAY, '€')).toMatchObject({ amount: '59,70', input: { amount: 59.7 } })
  expect(checkPay(client, { months: '1', amount: '19,90' }, TODAY, 'Ar').input).toBeNull()
  expect(subscriberForm(client, TODAY).monthly).toBe('19,90')
})

test('formulaire abonné : première échéance dans un mois, mot de passe vide = inchangé', () => {
  const blank = subscriberForm(null, TODAY)
  expect(blank).toMatchObject({ tracked: true, dueOn: '2027-01-24' })
  expect(Object.keys(checkSubscriber(blank, 'new', 'Ar').errors).sort()).toEqual(['monthly', 'name', 'password', 'profile'])
  const filled = { ...blank, name: 'soa', password: 'Azerty12', profile: '5M', monthly: '50 000' }
  expect(checkSubscriber(filled, 'new', 'Ar').values).toMatchObject({
    name: 'soa', password: 'Azerty12', address: '', tracking: { phone: '', monthly: 50_000, dueOn: '2027-01-24' }
  })
  expect(checkSubscriber({ ...filled, tracked: false, monthly: '' }, 'new', 'Ar').values).toMatchObject({ tracking: null })
  expect(checkSubscriber({ ...filled, address: '10.0.0' }, 'new', 'Ar').errors).toHaveProperty('address')
  // Un compte fait dans Winbox peut porter un nom que Tapakila refuserait à la création.
  const old = subscriberForm(sub('Rakoto Jean', 'late', '2026-12-10'), TODAY)
  expect(checkSubscriber(old, 'edit', 'Ar').values).toMatchObject({ password: null, tracking: { phone: '034 12', dueOn: '2026-12-10' } })
  expect(subscriberForm(sub('x', 'untracked'), TODAY).tracked).toBe(false)
})

test('mot de passe généré : assez long, sans caractère ambigu, jamais le même', () => {
  const made = new Set(Array.from({ length: 200 }, randomPassword))
  expect(made.size).toBe(200)
  for (const password of made) expect(password).toMatch(/^[a-hjkmnp-z2-9]{10}$/)
})

test('profil : débit simple, rafales gardées, adresse vérifiée', () => {
  const profile = { id: '*1', name: '5M', rateLimit: '1M/5M', localAddress: '10.0.0.1', remoteAddress: 'abonnes', builtin: false }
  expect(checkPppProfile({ ...pppProfileForm(profile), down: '8m' }, ['abonnes']).input).toEqual({
    name: '5M', rateLimit: '1M/8M', localAddress: '10.0.0.1', remoteAddress: 'abonnes'
  })
  const burst = '1M/5M 2M/10M 1M/5M 10/10'
  expect(checkPppProfile(pppProfileForm({ ...profile, rateLimit: burst }), ['abonnes']).input!.rateLimit).toBe(burst)
  expect(checkPppProfile({ ...pppProfileForm(null), name: 'x', up: '1M', local: 'inconnu' }, []).errors).toMatchObject({
    rateLimit: expect.any(String), local: expect.any(String)
  })
})
