import type { DB } from '../db/database'

export type AuditAction =
  | 'router.create'
  | 'router.update'
  | 'router.delete'
  | 'profile.create'
  | 'profile.update'
  | 'profile.delete'
  | 'tickets.create'
  | 'tickets.cancel'
  | 'tickets.print'
  | 'client.disconnect'
  | 'ticket.disable'
  | 'ticket.enable'
  | 'ticket.reset'
  | 'host.remove'
  | 'sale.cancel'
  | 'access.add'
  | 'access.enable'
  | 'access.disable'
  | 'access.remove'
  | 'lease.keep'
  | 'lease.release'
  | 'cookie.remove'
  | 'subscriber.create'
  | 'subscriber.update'
  | 'subscriber.suspend'
  | 'subscriber.resume'
  | 'subscriber.remove'
  | 'subscriber.disconnect'
  | 'ppp-profile.create'
  | 'ppp-profile.update'
  | 'ppp-profile.remove'
  | 'payment.add'
  | 'payment.cancel'
  | 'cash.open'
  | 'cash.close'
  | 'cash.movement'
  | 'cash.movement-remove'
  | 'cash.routers'
  | 'auth.setup'
  | 'auth.password-changed'
  | 'auth.lockout'

export interface AuditEntry {
  at: string
  action: AuditAction
  detail: string
}

/** Journal des actions sensibles (jamais de mot de passe dans `detail`). */
export class AuditService {
  constructor(private readonly db: DB) {}

  record(action: AuditAction, detail: string): void {
    this.db.prepare('insert into audit_log(action, detail) values (?, ?)').run(action, detail)
  }

  recent(limit: number): AuditEntry[] {
    return this.db
      .prepare('select at, action, detail from audit_log order by id desc limit ?')
      .all(limit) as AuditEntry[]
  }
}
