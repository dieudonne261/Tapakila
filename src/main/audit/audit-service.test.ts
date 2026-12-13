import { expect, test } from 'vitest'
import { migratedDb } from '../testing/db'
import { AuditService } from './audit-service'

test('enregistre et relit une action', () => {
  const audit = new AuditService(migratedDb())
  audit.record('router.update', 'Cyber 1')
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.update', detail: 'Cyber 1', at: expect.stringMatching(/Z$/) })
})
