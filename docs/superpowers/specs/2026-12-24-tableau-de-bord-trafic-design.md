# Tableau de bord et trafic : conception

Validée par le gérant le 24 décembre 2026. Fin du lot 3 (`docs/cahier-des-charges.md`, module 6).

## But

Voir d'un coup d'œil l'état de tous les routeurs, être prévenu d'un problème depuis n'importe quelle page, et suivre en direct le débit d'une interface.

## Approches

| Approche | Avis |
| --- | --- |
| **Débit calculé à partir des compteurs des interfaces** (retenue) | Une lecture brève, droits de lecture seulement, toutes les interfaces d'un coup |
| `monitor-traffic` en continu | Occupe la connexion qui sert aussi aux tickets |
| Bibliothèque de graphiques | Dépendance lourde pour deux courbes |

## Tableau de bord

- Indicateurs : clients connectés (tous les routeurs), routeurs en ligne, alertes. « Disponibilité » disparaît.
- Carte d'un routeur : état, connectés, durée d'allumage, processeur, mémoire, boutons « Connectés » et « Trafic » qui choisissent ce routeur.
- Actualisé toutes les 10 s, page ouverte et fenêtre visible.

## Alertes

- Routeur hors ligne, ou processeur au-dessus de 90 % à deux contrôles de suite ; fin sous 80 %.
- Le contrôle de santé de 30 s demande `/system/resource` au lieu de l'identité : aucune demande de plus.
- Une notification par alerte, sur toute page ; l'alerte reste sur le tableau de bord jusqu'au retour à la normale.
- Au démarrage, un routeur éteint est montré sur le tableau de bord, sans notification.

## Trafic

- Toutes les interfaces du routeur choisi avec leur débit ; un clic affiche le graphique des 5 dernières minutes. Choix retenu par routeur.
- Une lecture toutes les 2 s, page ouverte et fenêtre visible. Pas d'historique gardé.
- « Descendant » : ce que les clients téléchargent. Sur l'interface du hotspot et les ports de son pont, le sens est inversé (le routeur y émet ce que le client reçoit).
- Compteur remis à zéro (redémarrage) ou mesure manquante : trou dans la courbe, jamais une pointe fausse.
- Deux courbes distinctes par la couleur et par le trait (plein, pointillé), étiquetées.

## Limites

Alertes seulement quand Tapakila est ouvert. Débits à comparer avec Winbox sur un vrai MikroTik.
