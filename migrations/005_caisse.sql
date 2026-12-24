-- Caisse. Les totaux sont figés à la clôture : une caisse clôturée ne change plus.

ALTER TABLE routers ADD COLUMN in_cash INTEGER NOT NULL DEFAULT 1 CHECK (in_cash IN (0, 1));

CREATE TABLE cash_sessions (
  id INTEGER PRIMARY KEY,
  opened_at TEXT NOT NULL,
  opening_float REAL NOT NULL CHECK (opening_float >= 0),
  -- Tickets payés pas encore utilisés à la clôture précédente : leur argent a déjà été compté.
  carried REAL NOT NULL,
  -- La caisse contient les ventes de numéro after_sale_id (exclu) à last_sale_id (compris) : jamais deux fois la même.
  after_sale_id INTEGER NOT NULL,
  last_sale_id INTEGER,
  closed_at TEXT,
  sales_count INTEGER,
  sales_amount REAL,
  late_count INTEGER,
  late_amount REAL,
  entries REAL,
  exits REAL,
  unused REAL,
  expected REAL,
  counted REAL,
  comment TEXT
);

-- Une seule caisse ouverte à la fois.
CREATE UNIQUE INDEX cash_sessions_open ON cash_sessions((closed_at IS NULL)) WHERE closed_at IS NULL;
CREATE INDEX cash_sessions_closed_at ON cash_sessions(closed_at);

CREATE TABLE cash_movements (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES cash_sessions(id),
  at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('in', 'out')),
  amount REAL NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL
);

CREATE INDEX cash_movements_session ON cash_movements(session_id);
