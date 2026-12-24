-- Ventes copiées des routeurs. Prix, devise et nom du routeur sont copiés : l'historique survit aux changements.

CREATE TABLE sales (
  id INTEGER PRIMARY KEY,
  router_id INTEGER REFERENCES routers(id) ON DELETE SET NULL,
  router_name TEXT NOT NULL,
  -- Enregistrement complet du routeur (date, heure, code, appareil) : une vente n'entre qu'une fois.
  record TEXT NOT NULL UNIQUE,
  -- Heure du routeur, sans fuseau : AAAA-MM-JJTHH:MM:SS.
  sold_at TEXT NOT NULL,
  clock_lost INTEGER NOT NULL DEFAULT 0,
  code TEXT NOT NULL,
  profile TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL,
  read_at TEXT NOT NULL,
  cancelled_at TEXT,
  cancel_reason TEXT
);

CREATE INDEX sales_sold_at ON sales(sold_at);
CREATE INDEX sales_router ON sales(router_id, sold_at);
