-- Version publique : chaque commerce a son nom, sa devise et son logo.

-- `png` vide : logo Dede Services des premières versions, mis en place au premier usage.
CREATE TABLE business_logo (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  png BLOB NOT NULL
);

-- Devise au moment de l'ouverture : une clôture garde la sienne. Jusqu'ici, la caisse ne comptait que l'ariary.
ALTER TABLE cash_sessions ADD COLUMN currency TEXT NOT NULL DEFAULT 'Ar';

-- PC déjà installé : rien ne change pour lui.
INSERT OR IGNORE INTO settings(key, value) SELECT 'businessName', '"Dede Services"' WHERE EXISTS (SELECT 1 FROM users);
INSERT OR IGNORE INTO settings(key, value) SELECT 'currency', '"Ar"' WHERE EXISTS (SELECT 1 FROM users);
INSERT INTO business_logo(id, png) SELECT 1, x'' WHERE EXISTS (SELECT 1 FROM users);
