import init from '../../../migrations/001_init.sql?raw'
import tickets from '../../../migrations/002_tickets.sql?raw'
import impression from '../../../migrations/003_impression.sql?raw'
import ventes from '../../../migrations/004_ventes.sql?raw'
import caisse from '../../../migrations/005_caisse.sql?raw'
import abonnes from '../../../migrations/006_abonnes.sql?raw'
import commerce from '../../../migrations/007_commerce.sql?raw'
import nouveautes from '../../../migrations/008_nouveautes.sql?raw'
import type { Migration } from './database'

export const MIGRATIONS: Migration[] = [
  { version: 1, sql: init },
  { version: 2, sql: tickets },
  { version: 3, sql: impression },
  { version: 4, sql: ventes },
  { version: 5, sql: caisse },
  { version: 6, sql: abonnes },
  { version: 7, sql: commerce },
  { version: 8, sql: nouveautes }
]
