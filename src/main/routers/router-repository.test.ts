import { beforeEach, expect, test } from 'vitest'
import { migratedDb } from '../testing/db'
import { RouterRepository, type NewRouterRow } from './router-repository'

const row: NewRouterRow = {
  name: 'Cyber 1',
  host: '192.168.88.1',
  port: 8729,
  useTls: true,
  username: 'admin',
  passwordEnc: Buffer.from([1, 2, 3, 250]),
  hotspotName: 'Dede WiFi',
  currency: 'Ar'
}

let repo: RouterRepository
beforeEach(() => {
  repo = new RouterRepository(migratedDb())
})

test('insertion puis lecture : booléen et Buffer restitués', () => {
  const id = repo.insert(row)
  const got = repo.get(id)
  expect(got).toMatchObject({ ...row, id })
  expect(got?.useTls).toBe(true)
  expect(Buffer.isBuffer(got?.passwordEnc)).toBe(true)
  expect(got?.createdAt).toMatch(/^\d{4}-\d\d-\d\dT.+Z$/)
  expect(repo.get(id + 100)).toBeUndefined()
})

test('list triée par nom, casse ignorée', () => {
  repo.insert({ ...row, name: 'zèbre' })
  repo.insert({ ...row, name: 'Alpha' })
  repo.insert({ ...row, name: 'beta' })
  expect(repo.list().map((r) => r.name)).toEqual(['Alpha', 'beta', 'zèbre'])
})

test('update remplace les champs et met à jour updated_at', () => {
  const id = repo.insert(row)
  const before = repo.get(id)!
  repo.update(id, { ...row, host: '10.0.0.2', useTls: false, port: 8728 })
  const after = repo.get(id)!
  expect(after).toMatchObject({ host: '10.0.0.2', useTls: false, port: 8728, createdAt: before.createdAt })
  expect(after.updatedAt >= before.updatedAt).toBe(true)
})

test('nom en double → DUPLICATE_NAME, à la création comme à la modification', () => {
  const id = repo.insert(row)
  expect(() => repo.insert({ ...row, name: 'CYBER 1' })).toThrow(expect.objectContaining({ code: 'DUPLICATE_NAME' }))
  const other = repo.insert({ ...row, name: 'Cyber 2' })
  expect(() => repo.update(other, { ...row, name: 'cyber 1' })).toThrow(expect.objectContaining({ code: 'DUPLICATE_NAME' }))
  expect(repo.get(id)?.name).toBe('Cyber 1')
})

test('delete', () => {
  const id = repo.insert(row)
  expect(repo.delete(id)).toBe(true)
  expect(repo.delete(id)).toBe(false)
  expect(repo.list()).toEqual([])
})
