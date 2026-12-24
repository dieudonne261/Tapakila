# Réseau : conception

Validée par le gérant le 24 décembre 2026. Premier module du lot 5 (`docs/cahier-des-charges.md`, module 7). Le PPPoE suit, avec sa propre conception.

## But

Laisser passer un appareil sans ticket, en bloquer un autre, garder la même adresse à un appareil et faire retaper un code, sans ouvrir Winbox.

**Exclu** : réglages du serveur DHCP, limites de débit, plages d'adresses, traduction d'adresse (`to-address`).

## Approches

| Approche | Avis |
| --- | --- |
| **Une page Réseau à trois onglets, actions simples** (retenue) | Même usage que Connectés ; aucun réglage dangereux à portée de clic |
| Ajouter ces listes à l'écran Connectés | Un menu de moins, mais six onglets sur une page |
| Toutes les tables du routeur, modifiables comme dans Winbox | Complet, mais une erreur peut couper le réseau |

## Écran

Un routeur à la fois, celui choisi en haut. Recherche commune ; une MAC se tape avec ou sans séparateurs. Lecture de l'onglet ouvert toutes les 30 s et avec F5. Hors ligne : dernière liste grisée, actions bloquées. Au-delà de 200 lignes, les 200 premières ; la recherche porte sur toutes.

| Onglet | Colonnes | Actions |
| --- | --- | --- |
| **Accès** (IP bindings) | nom, MAC, IP, type (Sans ticket, Bloqué, Normal), actif ou non | Ajouter, activer, désactiver, supprimer |
| **Adresses** (baux DHCP) | nom de l'appareil, IP, MAC, Fixe ou Automatique, dernière activité | Garder cette adresse, rendre automatique |
| **Cookies** | code du ticket, MAC, expire dans | Supprimer |

**Ajouter un accès** : choisir un appareil dans la liste de ceux vus par le routeur (nom, MAC, IP) ou taper sa MAC ; « Sans ticket » ou « Bloqué » ; un nom obligatoire (« Imprimante »), écrit en commentaire sur le routeur. L'appareil est reconnu par sa MAC seule : son adresse IP peut changer.

## Effet sur le routeur

| Action | Commandes |
| --- | --- |
| Ajouter, activer, désactiver, supprimer un accès | `/ip/hotspot/ip-binding`, puis l'appareil est retiré des hôtes du hotspot pour que le changement vaille tout de suite |
| Bloquer un appareil connecté | en plus, son cookie et sa session sont retirés |
| Garder cette adresse | `/ip/dhcp-server/lease/make-static` |
| Rendre automatique | bail fixe supprimé ; l'appareil redemande une adresse à son prochain renouvellement |
| Supprimer un cookie | `/ip/hotspot/cookie/remove` ; une session ouverte continue |

- Chaque action relit d'abord la ligne : un numéro peut désigner autre chose depuis l'affichage. Ligne disparue : message et liste relue.
- Confirmation avant bloquer, supprimer et rendre automatique. Journal pour chaque action, sauf les lectures.
- **Appareils protégés** : bloquer la MAC de ce PC est refusé, sinon Tapakila perdrait le routeur.
- Une MAC a un seul accès créé par Tapakila : un doublon est refusé et l'accès existant est nommé.
- Accès faits dans Winbox (type normal, plage d'adresses) : montrés, activables et supprimables, jamais réécrits.
- Les droits `read` et `write` du README suffisent.

## Limites

- Un appareil « Sans ticket » navigue gratuitement et sans fin : aucune vente, aucun temps limité. La fenêtre d'ajout le dit.
- Un téléphone peut présenter une autre MAC (adresse Wi-Fi privée) : il échappe alors au blocage, ou perd son accès sans ticket.

## À vérifier sur un vrai MikroTik (RouterOS v6)

La documentation officielle lue décrit RouterOS 7 et ne dit pas ce qui arrive à un appareil déjà connecté.

1. Accès ajouté, désactivé ou supprimé : l'effet est immédiat après le retrait de l'hôte.
2. `make-static` accepte l'identifiant de la ligne par l'API ; des utilisateurs l'appellent avec `numbers`.
3. Bail fixe supprimé : l'appareil retrouve une adresse sans être rebranché.
