import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuditService } from '../audit/audit-service'
import type { DB } from '../db/database'
import { migratedDb } from '../testing/db'
import { AuthService } from './auth-service'

vi.setConfig({ testTimeout: 30_000 })

const MANAGER = { managerName: 'Dede', password: 'motdepasse1' }

let db: DB
let audit: AuditService
let auth: AuthService

beforeEach(() => {
  db = migratedDb()
  audit = new AuditService(db)
  auth = new AuthService(db, audit)
})

afterEach(() => {
  auth.lock()
  vi.useRealTimers()
})

test('base neuve : aucun compte', () => {
  expect(auth.state()).toEqual({ hasAccount: false, unlocked: false, managerName: null, retryAfterMs: 0 })
})

test('setup crée le gérant et déverrouille', async () => {
  expect(await auth.setup(MANAGER)).toEqual({ hasAccount: true, unlocked: true, managerName: 'Dede', retryAfterMs: 0 })
  expect(db.prepare('select role from users').pluck().get()).toBe('gerant')
  expect(audit.recent(1)[0]?.action).toBe('auth.setup')
  await expect(auth.setup({ managerName: 'X', password: 'motdepasse2' })).rejects.toMatchObject({ code: 'ACCOUNT_EXISTS' })
})

test('le mot de passe stocké est haché', async () => {
  await auth.setup(MANAGER)
  const stored = db.prepare('select password_hash from users').pluck().get() as string
  expect(stored).not.toContain('motdepasse1')
  expect(stored).toMatch(/^scrypt\$/)
  expect(JSON.stringify(audit.recent(10))).not.toContain('motdepasse1')
})

test('connexion sans compte : NO_ACCOUNT', async () => {
  await expect(auth.login({ password: 'motdepasse1' })).rejects.toMatchObject({ code: 'NO_ACCOUNT' })
})

test('connexion : bon et mauvais mot de passe', async () => {
  await auth.setup(MANAGER)
  auth.lock()
  expect(auth.isUnlocked()).toBe(false)
  await expect(auth.login({ password: 'faux-mdp' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  expect((await auth.login({ password: 'motdepasse1' })).unlocked).toBe(true)
})

test('5 échecs bloquent 60 s, même avec le bon mot de passe', async () => {
  vi.useFakeTimers()
  await auth.setup(MANAGER)
  auth.lock()
  for (let i = 0; i < 5; i++) {
    await expect(auth.login({ password: 'faux' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  }
  await expect(auth.login({ password: 'motdepasse1' })).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS', detail: '60' })
  expect(auth.state().retryAfterMs).toBe(60_000)
  expect(audit.recent(1)[0]?.action).toBe('auth.lockout')
  vi.advanceTimersByTime(60_001)
  expect(auth.state().retryAfterMs).toBe(0)
  expect((await auth.login({ password: 'motdepasse1' })).unlocked).toBe(true)
})

test('une connexion réussie remet le compteur d\'échecs à zéro', async () => {
  await auth.setup(MANAGER)
  auth.lock()
  for (let i = 0; i < 4; i++) await expect(auth.login({ password: 'faux' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  await auth.login({ password: 'motdepasse1' })
  auth.lock()
  for (let i = 0; i < 4; i++) await expect(auth.login({ password: 'faux' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  expect((await auth.login({ password: 'motdepasse1' })).unlocked).toBe(true)
})

test('verrouillage après 10 minutes sans activité', async () => {
  vi.useFakeTimers()
  await auth.setup(MANAGER)
  const onLocked = vi.fn()
  auth.on('locked', onLocked)
  vi.advanceTimersByTime(599_000)
  expect(auth.isUnlocked()).toBe(true)
  auth.touch()
  vi.advanceTimersByTime(599_000)
  expect(auth.isUnlocked()).toBe(true)
  vi.advanceTimersByTime(2_000)
  expect(auth.isUnlocked()).toBe(false)
  expect(onLocked).toHaveBeenCalledTimes(1)
  expect(onLocked).toHaveBeenCalledWith({ hasAccount: true, unlocked: false, managerName: 'Dede', retryAfterMs: 0 })
})

test('touch ne déverrouille pas une session verrouillée', async () => {
  await auth.setup(MANAGER)
  auth.lock()
  auth.touch()
  expect(auth.isUnlocked()).toBe(false)
})

test('changer le mot de passe exige l\'actuel', async () => {
  await auth.setup(MANAGER)
  await expect(auth.changePassword({ current: 'faux', next: 'nouveau-mdp' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  await auth.changePassword({ current: 'motdepasse1', next: 'nouveau-mdp' })
  expect(audit.recent(1)[0]?.action).toBe('auth.password-changed')
  auth.lock()
  await expect(auth.login({ password: 'motdepasse1' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  expect((await auth.login({ password: 'nouveau-mdp' })).unlocked).toBe(true)
})

test('des essais lancés en parallèle ne contournent pas le blocage', async () => {
  await auth.setup(MANAGER)
  auth.lock()
  const results = await Promise.allSettled(
    Array.from({ length: 12 }, (_v, i) => auth.login({ password: `mauvais-${i}` }))
  )
  const codes = results.map((r) => (r.status === 'rejected' ? (r.reason as { code: string }).code : 'ok'))
  expect(codes.filter((c) => c === 'BAD_PASSWORD')).toHaveLength(5)
  expect(codes.filter((c) => c === 'TOO_MANY_ATTEMPTS')).toHaveLength(7)
  await expect(auth.login({ password: MANAGER.password })).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' })
})

test('confirm vérifie le mot de passe sans ouvrir la session, et compte les essais avec la connexion', async () => {
  await auth.setup(MANAGER)
  auth.lock()
  await auth.confirm({ password: 'motdepasse1' })
  expect(auth.isUnlocked()).toBe(false)
  for (let i = 0; i < 5; i++) await expect(auth.confirm({ password: 'faux' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  await expect(auth.login({ password: 'motdepasse1' })).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS' })
})
