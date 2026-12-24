-- Dernière version dont les nouveautés ont été montrées. Un PC déjà installé verra celles de la 0.3.0 ; un nouveau
-- commerce, qui n'a pas ce réglage, verra la fenêtre de bienvenue.
INSERT OR IGNORE INTO settings(key, value) SELECT 'seenVersion', '"0.2.0"' WHERE EXISTS (SELECT 1 FROM users);
