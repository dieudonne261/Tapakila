# Caisse : conception

Proposée au gérant le 24 décembre 2026, réalisée à sa demande. Second module du lot 4 (`docs/cahier-des-charges.md`, module 5).

## But

Savoir à chaque clôture si l'argent du tiroir correspond aux ventes, et garder l'historique des écarts.

## Approches

| Approche | Avis |
| --- | --- |
| **Chaque vente entre dans la caisse ouverte quand le PC la lit** (retenue) | Comptée une seule fois ; une caisse clôturée ne change plus |
| Compter les ventes par date, de minuit à minuit | Plus simple, mais une vente lue en retard changerait une caisse déjà clôturée |
| Compter les tickets imprimés qui restent | Plus juste, mais un inventaire à faire chaque soir |

## Règles

- Une seule caisse, en ariary (`Ar`). Les ventes dans une autre devise ne sont pas comptées ; l'écran le dit.
- Le gérant coche les routeurs dont l'argent arrive dans ce tiroir. Tous le sont au départ.
- **Attendu** = fond + ventes + entrées − sorties + tickets payés pas encore utilisés − ceux de la clôture précédente.
- Tickets payés pas encore utilisés : montant total facultatif à la clôture, anciens compris, retiré de la caisse suivante.
- Entrée ou sortie : montant et motif obligatoires. Supprimable tant que la caisse est ouverte ; noté dans le journal.
- Clôture : montant compté, écart affiché (manque ou surplus), commentaire obligatoire s'il y a un écart. Définitive.
- Une vente faite avant la clôture précédente mais lue après compte dans la caisse en cours, signalée « lue en retard ».
- Les ventes faites avant la toute première ouverture, ou avant l'ajout du routeur, ne comptent jamais : l'historique de Mikhmon n'entre pas dans la caisse.
- Vente annulée : retirée de la caisse ouverte ; une caisse clôturée ne change pas.
- À la clôture, les routeurs en ligne sont relus ; un routeur hors ligne est signalé. Si l'attendu change pendant la saisie, la clôture est refusée et le nouveau montant affiché.

## Écran

Caisse fermée : fond de caisse (dernier montant compté proposé) et bouton Ouvrir. Caisse ouverte : calcul de l'attendu ligne par ligne, Entrée, Sortie, Clôturer, liste des mouvements. Dessous, l'historique des clôtures par mois, avec le total des écarts. Impression ou PDF d'une clôture et de l'historique du mois.

## Limites

Une seule caisse et un seul utilisateur en V1. Les ventes des profils sans enregistrement manquent : l'écran Ventes les signale. Le jour de la première ouverture, un routeur dont l'heure est fausse peut décaler ses premières ventes.
