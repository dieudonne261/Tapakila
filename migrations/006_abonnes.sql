-- Abonnés PPPoE : le compte est sur le routeur, son suivi et ses paiements ici. Dates d'échéance : AAAA-MM-JJ.

CREATE TABLE subscribers (
  id INTEGER PRIMARY KEY,
  router_id INTEGER REFERENCES routers(id) ON DELETE SET NULL,
  router_name TEXT NOT NULL,
  -- Nom de connexion : relie le suivi au compte du routeur.
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  monthly REAL NOT NULL CHECK (monthly >= 0),
  due_on TEXT NOT NULL,
  -- Jour voulu : une échéance du 31 passe au 28 février puis revient au 31.
  due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  -- Dernier état lu sur le routeur : les retards se comptent aussi routeur éteint.
  state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'suspended', 'absent')),
  created_at TEXT NOT NULL,
  removed_at TEXT
);

CREATE UNIQUE INDEX subscribers_name ON subscribers(router_id, name) WHERE removed_at IS NULL;

CREATE TABLE subscriber_payments (
  id INTEGER PRIMARY KEY,
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id),
  paid_at TEXT NOT NULL,
  months INTEGER NOT NULL CHECK (months BETWEEN 1 AND 12),
  amount REAL NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL,
  due_before TEXT NOT NULL,
  day_before INTEGER NOT NULL,
  due_after TEXT NOT NULL,
  cash_movement_id INTEGER REFERENCES cash_movements(id) ON DELETE SET NULL,
  cancelled_at TEXT,
  cancel_reason TEXT
);

CREATE INDEX subscriber_payments_subscriber ON subscriber_payments(subscriber_id);
CREATE INDEX subscriber_payments_paid_at ON subscriber_payments(paid_at);
CREATE INDEX subscriber_payments_movement ON subscriber_payments(cash_movement_id);
