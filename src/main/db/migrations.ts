import init from '../../../migrations/001_init.sql?raw'
import type { Migration } from './database'

export const MIGRATIONS: Migration[] = [{ version: 1, sql: init }]
