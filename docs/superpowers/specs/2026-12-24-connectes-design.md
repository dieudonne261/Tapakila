# Connectés en direct : conception

Validée par le gérant le 24 décembre 2026. Premier module du lot 3 (`docs/cahier-des-charges.md`, module 3). Le tableau de bord et le trafic suivent.

## But

Voir qui est en ligne sur le routeur choisi et agir sur un client ou son ticket, sans charger le routeur.

## Approches

| Approche | Avis |
| --- | --- |
| **Lire les connectés toutes les 10 s, et seulement les tickets inconnus** (retenue) | Peu de données, même avec des milliers de tickets |
| Relire tous les tickets à chaque fois | Trop lourd pour un petit routeur |
| Écoute permanente (`listen`) | Occupe la connexion, à refaire après chaque coupure |

## Écran

- Trois onglets : **Connectés**, **Désactivés** (tickets bloqués), **Appareils** (vus par le hotspot, avec ou sans ticket).
- Connectés : code, profil, appareil (IP et MAC), durée, données (reçues et envoyées), temps restant. Tri, recherche, filtre par profil.
- Temps restant : le plus court entre la limite de connexion et la date d'expiration écrite dans le commentaire du ticket, comparée à l'horloge **du routeur**.
- Lecture toutes les 10 s et avec F5 ; arrêtée fenêtre réduite, session verrouillée ou autre page. Hors ligne : dernière liste grisée, actions bloquées.

## Actions

| Action | Effet sur le routeur |
| --- | --- |
| Déconnecter | cookie retiré, puis session coupée : le client retape son code |
| Désactiver | ticket `disabled=yes`, puis comme déconnecter |
| Réactiver | ticket `disabled=no` |
| Réinitialiser | compteurs à zéro, commentaire du lot remis (vide s'il est inconnu), puis comme déconnecter ; la limite de temps est gardée |
| Supprimer un appareil | hôte retiré du hotspot |

- Confirmation avant désactiver, réinitialiser et supprimer. Journal pour chaque action.
- Réinitialiser compte une deuxième vente à la connexion suivante si le profil enregistre les ventes : écrit dans la confirmation.
- Un ticket bloqué par l'expiration (profil « bloquer ») retrouve la limite de temps de son lot ; sans lot connu, aucune.

## Limites

Un routeur à la fois. L'effet du retrait du cookie est à vérifier sur un vrai MikroTik.
