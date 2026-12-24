# Profils et tarifs : conception

Validée par le gérant le 24 décembre 2026. Premier module du lot 2 (`docs/cahier-des-charges.md`, module 2).

## But

Gérer depuis Tapakila les profils hotspot de chaque routeur (débit, appareils, validité, prix, expiration). Les tickets, étape suivante, tirent leur prix et leur validité du profil.

**Inclus** : liste, création, modification, suppression, copie vers plusieurs routeurs, lecture des profils faits avec Mikhmon.
**Exclu** : tickets, rapports de ventes, file parente et pool d'adresses (conservés sur un profil existant, non affichés, non copiés).
**À ne jamais faire** : modifier un profil sans enregistrement demandé ; écraser un profil lors d'une copie ; reprendre du code de Mikhmon (GPL v2).

## Approches

| Approche | Avis |
| --- | --- |
| **Nos scripts, au format de données de Mikhmon** (retenue) | Mikhmon, gardé en secours jusqu'au lot 4, lit nos profils, et nous les siens |
| Format propre à Tapakila | Mikhmon n'afficherait plus ni prix ni validité |
| Limites natives de RouterOS | Elles comptent le temps de connexion, pas une durée depuis la première connexion |

## Données sur le routeur

Le routeur est la seule source : aucun profil n'est copié dans la base locale. Le prix sera recopié dans chaque lot de tickets.

- **En-tête** au début de `on-login` : `:put (",MODE,PRIX,VALIDITÉ,PRIX2,,VERROU,")`. `MODE` : `rem`, `remc`, `ntf`, `ntfc`. Sans expiration : `:put (",,PRIX,,PRIX2,noexp,VERROU,")`. `VERROU` : `Enable` ou `Disable`.
- **Prix** : un seul, `PRIX` (celui des ventes de Mikhmon). `PRIX2` d'un profil existant est conservé ; `0` pour un nouveau.
- **Expiration d'un ticket** : à la première connexion (commentaire vide ou commençant par `vc` ou `up`), le commentaire devient la date d'expiration, `dec/25/2026 10:00:00`.
- **Vente enregistrée** (`remc`, `ntfc`) : une entrée `/system script`, commentaire `mikhmon`, nom `date-|-heure-|-ticket-|-prix-|-ip-|-mac-|-validité-|-profil-|-commentaire`, `owner` = mois et année (`dec2026`).
- **Surveillance** : une tâche `/system scheduler` du nom du profil, commentaire `Monitor Profile NOM`, toutes les 2 minutes. Ticket expiré : supprimé, ou bloqué par `limit-uptime=1s`, et déconnecté.

Nos scripts calculent la date eux-mêmes, lisent les deux formats de date (RouterOS 6 et 7) et ne font rien tant que l'année du routeur est antérieure à 2024 (horloge perdue après une coupure).

## Écran

Pour le routeur choisi dans la barre de titre. Colonnes : nom, débit, appareils, validité, prix, à l'expiration, actions (modifier, copier, supprimer). Boutons Actualiser (F5) et Nouveau profil.

- Formulaire : nom, débit montant et descendant, appareils (vide = illimité), action à l'expiration, validité, prix, verrouillage sur le premier appareil. Par défaut : un appareil, supprimer et enregistrer la vente.
- Un débit avancé (rafales) est affiché tel quel et conservé.
- Un script qui n'est pas le nôtre : le formulaire prévient qu'il sera remplacé.
- Expiration demandée mais tâche absente du routeur : « Expiration inactive » dans la liste ; enregistrer le profil la répare.
- Suppression refusée si des tickets utilisent le profil, avec leur nombre. Le profil `default` ne se supprime pas.
- Copie : résultat par routeur ; un nom déjà pris est signalé, jamais écrasé.
- Routeur hors ligne : message et bouton Reconnecter.
- Droits RouterOS insuffisants : message dédié.

## Limite

Le faux routeur n'exécute pas les scripts. L'expiration doit être essayée sur un vrai MikroTik, avec un profil de test, avant de servir en caisse.
