# Génération de tickets : conception

Validée par le gérant le 24 décembre 2026. Deuxième module du lot 2 (`docs/cahier-des-charges.md`, module 1). L'impression A4 suit, avec sa propre conception.

## But

Générer de 1 à 500 tickets d'un profil, sans perte ni doublon malgré les coupures, et ne laisser imprimer que des tickets que le routeur connaît.

## Approches

| Approche | Avis |
| --- | --- |
| **Lot enregistré sur le PC, tickets envoyés un par un** (retenue) | Résultat connu pour chaque ticket, reprise possible, le reste du logiciel garde l'accès au routeur |
| Fichier importé par le routeur | Demande le droit `ftp` et ne dit pas clairement quels tickets ont échoué |
| Envoi puis enregistrement | Une coupure laisse sur le routeur des tickets inconnus du PC |

## Règles

- **Codes** : chiffres, lettres minuscules ou mélange (par défaut), 4 à 12 caractères (6 par défaut), tirés par un générateur cryptographique. Lettres sans `i`, `l`, `o` ; mélange sans `0` ni `1`. Préfixe facultatif, 6 caractères au plus.
- **Sécurité** : au moins 1 000 codes possibles par ticket du lot, préfixe non compté.
- **Modes** : code = mot de passe (commentaire `vc-`), ou utilisateur + mot de passe (`up-`).
- **Commentaire** sur le routeur : `vc-123-12.24.26-texte`, comme Mikhmon, qui peut ainsi réimprimer le lot. Il est unique par routeur dans la base.
- **Prix, devise et validité** sont copiés du profil dans le lot.
- **Profil refusé** : sans prix, ou avec une expiration inactive.
- **Limites facultatives** : temps de connexion (`limit-uptime`) et données (`limit-bytes-total`, 1 Mo = 1 048 576 octets).
- Un seul envoi à la fois par routeur.

## Envoi, reprise, annulation

- Le lot et ses codes sont enregistrés avant le premier envoi. États d'un ticket : à envoyer, créé, refusé, annulé.
- Code déjà pris sur le routeur : remplacé et renvoyé. Autre refus : gardé avec son message ; dix refus de suite arrêtent l'envoi.
- Coupure ou délai dépassé : le lot reste « Incomplet ». « Reprendre » lit d'abord les tickets du lot présents sur le routeur, puis envoie le reste.
- Les états sont écrits par groupes de 20, pour ménager le disque ; une coupure entre deux écritures est corrigée par la reprise.
- **Annuler** : arrête l'envoi, supprime les tickets du lot jamais utilisés (commentaire du lot intact, durée nulle, pas connectés), garde le lot dans l'historique.
- L'envoi continue session verrouillée. Supprimer un routeur garde ses lots.

## Écran

Liste des lots du routeur choisi (200 derniers) : date, profil, commentaire, quantité, prix, état, actions (voir les codes, reprendre, annuler). Bouton « Générer des tickets » et Ctrl+G depuis toute page. Le formulaire montre le total du lot et mène aux Profils quand le profil est refusé.

## Limites

Les codes sont lisibles dans la base et ses sauvegardes, car la réimpression en a besoin. L'objectif de 500 tickets en 20 s se mesure sur un vrai routeur.
