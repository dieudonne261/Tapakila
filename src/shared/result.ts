export const ERROR_CODES = [
  'INVALID_INPUT',
  'LOCKED',
  'NO_ACCOUNT',
  'ACCOUNT_EXISTS',
  'BAD_PASSWORD',
  'TOO_MANY_ATTEMPTS',
  'NOT_FOUND',
  'DUPLICATE_NAME',
  'ROUTER_UNREACHABLE',
  'ROUTER_TIMEOUT',
  'ROUTER_AUTH_FAILED',
  'ROUTER_TLS_FAILED',
  'ROUTER_TRAP',
  'ROUTER_OFFLINE',
  'ROUTER_FORBIDDEN',
  'PROFILE_EXISTS',
  'PROFILE_IN_USE',
  'PROFILE_NO_PRICE',
  'PROFILE_INACTIVE',
  'BATCH_RUNNING',
  'CLIENT_GONE',
  'PRINT_NOTHING',
  'PRINT_INFO_MISSING',
  'PRINT_FAILED',
  'PRINT_SAVE_FAILED',
  'INTERNAL'
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export type Result<T> = { ok: true; value: T } | { ok: false; code: ErrorCode; detail?: string }
