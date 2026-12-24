-- Lots de tickets (lot 2). Le prix et le nom du routeur sont copiés : l'historique survit aux changements.

CREATE TABLE ticket_batches (
  id INTEGER PRIMARY KEY,
  router_id INTEGER REFERENCES routers(id) ON DELETE SET NULL,
  router_name TEXT NOT NULL,
  profile TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  currency TEXT NOT NULL,
  validity TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('code', 'pair')),
  prefix TEXT NOT NULL,
  code_kind TEXT NOT NULL CHECK (code_kind IN ('digits', 'letters', 'mixed')),
  code_length INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 500),
  note TEXT NOT NULL,
  comment TEXT NOT NULL,
  time_limit TEXT NOT NULL,
  data_limit INTEGER,
  created_at TEXT NOT NULL,
  cancelled_at TEXT
);

CREATE UNIQUE INDEX ticket_batches_comment ON ticket_batches(router_id, comment);

CREATE TABLE tickets (
  id INTEGER PRIMARY KEY,
  batch_id INTEGER NOT NULL REFERENCES ticket_batches(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  password TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'created', 'failed', 'cancelled')),
  error TEXT
);

CREATE INDEX tickets_batch_state ON tickets(batch_id, state);
CREATE INDEX tickets_code ON tickets(code);
