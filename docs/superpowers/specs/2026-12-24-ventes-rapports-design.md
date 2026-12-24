# Ventes et rapports : conception

Validée par le gérant le 24 décembre 2026. Premier module du lot 4 (`docs/cahier-des-charges.md`, module 4). La caisse suit, avec sa propre conception.

## But

Garder sur le PC un historique fiable des ventes de tous les routeurs, et en tirer des rapports par jour, semaine et mois.

## Approches

| Approche | Avis |
| --- | --- |
| **Copier les ventes du routeur dans la base du PC** (retenue) | Rapports rapides, historique gardé si le routeur est remis à zéro |
| Lire le routeur à chaque rapport, comme Mikhmon | Lent, perdu avec le routeur |
| Déduire la vente des tickets en ligne | Incomplet quand le PC est éteint |

## Lecture

- Une vente est écrite par le routeur à la première connexion du ticket (`/system/script`, commentaire `mikhmon`), au même format que Mikhmon : les anciennes ventes sont reprises.
- Lecture complète à chaque connexion au routeur, puis toutes les heures ; ventes du jour et de la veille toutes les minutes.
- L'enregistrement complet (date, heure, code, appareil) est unique : jamais compté deux fois, même si le routeur est supprimé puis rajouté.
- Prix : celui du lot si le ticket vient de Tapakila (prix imprimé), sinon celui de l'enregistrement.
- Horloge du routeur perdue (date avant 2015 ou dans le futur) : date de la vente voisine, et ligne signalée.
- Rien n'est effacé sur le routeur.

## Rapports

- Jour, semaine (dès lundi), mois ; tous les routeurs ou un seul. Montant, nombre de tickets, comparaison, graphique, totaux par profil et par routeur, détail.
- Période en cours : comparée au même moment de la précédente.
- Plusieurs devises : jamais additionnées ; un choix de devise apparaît.
- Annuler une vente : motif obligatoire, ligne barrée, plus comptée, notée dans le journal.
- Avertissements : profil avec un prix mais sans enregistrement des ventes ; routeur hors ligne.
- Export Excel (résumé et toutes les ventes) et PDF (résumé ; détail pour un jour). Aucune dépendance ajoutée.

## Limites

Un ticket acheté aujourd'hui et utilisé demain compte demain : à traiter dans la caisse. Un routeur remis à zéro avant la lecture perd ses dernières ventes.
