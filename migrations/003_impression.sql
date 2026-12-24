-- Impression des tickets : ce que le client doit savoir pour se connecter, et date de la dernière impression.

ALTER TABLE routers ADD COLUMN wifi_name TEXT NOT NULL DEFAULT '';
ALTER TABLE routers ADD COLUMN login_address TEXT NOT NULL DEFAULT '';
ALTER TABLE ticket_batches ADD COLUMN printed_at TEXT;
