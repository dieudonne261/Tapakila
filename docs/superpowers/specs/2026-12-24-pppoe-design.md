# PPPoE (abonnés) : conception

Validée par le gérant le 24 décembre 2026, avec la suspension manuelle des abonnés en retard. Second module du lot 5 (`docs/cahier-des-charges.md`, module 8).

## But

Gérer les abonnés PPPoE d'un routeur et savoir qui a payé, qui doit payer bientôt et qui est en retard.

**Exclu** : coupure automatique, factures et reçus, serveur PPPoE et pools d'adresses (à créer dans Winbox), limites de données, autres VPN (PPTP, L2TP…).

## Approches

| Approche | Avis |
| --- | --- |
| **Compte sur le routeur, échéance et paiements dans la base du PC** (retenue) | L'historique des paiements survit à une remise à zéro du routeur ; les retards se voient routeur éteint |
| Tout écrire dans le commentaire du compte, sur le routeur | Rien à garder sur le PC, mais aucun historique, et un commentaire modifié dans Winbox perd l'échéance |
| Tout garder sur le PC et recréer les comptes sur le routeur | Un compte fait dans Winbox serait ignoré ou écrasé |

## Écran

Un routeur à la fois, trois onglets. Recherche commune, F5, et hors ligne : dernière liste grisée, actions sur le routeur bloquées.

| Onglet | Colonnes | Actions |
| --- | --- | --- |
| **Abonnés** | nom, téléphone, profil, en ligne ou non, montant mensuel, échéance, état | Nouvel abonné, encaisser, modifier, suspendre, réactiver, supprimer, voir les paiements |
| **Connexions** | nom, IP, MAC, durée | Déconnecter |
| **Profils** | nom, débit montant et descendant, adresse du routeur, adresses des clients | Nouveau, modifier, supprimer |

**États d'un abonné** : À jour ; Bientôt (3 jours ou moins) ; En retard de n jours ; Suspendu ; Sans suivi (compte fait dans Winbox, pas encore de montant) ; Absent du routeur. Filtre par état. Les retards sont en premier.

Le tableau de bord montre le nombre d'abonnés en retard, tous routeurs réunis.

## Abonnés

- Nouvel abonné : nom de connexion, mot de passe (tapé ou généré), profil, adresse IP fixe facultative, téléphone facultatif, montant mensuel, première échéance (un mois après aujourd'hui par défaut).
- Le mot de passe est montré une seule fois, à la création. Il n'est ni gardé sur le PC, ni relu, ni écrit dans le journal ; « Modifier » permet d'en mettre un nouveau.
- Le nom de connexion ne se change pas : il relie le compte à ses paiements.
- Suspendre : compte `disabled=yes`, puis connexion coupée. Réactiver : `disabled=no`.
- Supprimer : compte retiré du routeur et connexion coupée ; ses paiements restent.
- Seuls les comptes de service `pppoe` et `any` sont montrés ; Tapakila crée en `pppoe`.

## Paiements

- **Encaisser** : 1 à 12 mois, montant proposé (mois × montant mensuel), modifiable.
- Nouvelle échéance : à partir de l'ancienne si l'abonné est actif, même en retard ; à partir d'aujourd'hui s'il est suspendu. La fenêtre montre la date avant de valider.
- Échéance le 31 : dernier jour du mois quand il est plus court, puis de nouveau le 31.
- Encaisser un abonné suspendu propose de le réactiver.
- **Caisse** : si elle est ouverte, et si le routeur est coché et en ariary, une entrée « Abonnement NOM, n mois » est ajoutée. Sinon le paiement est gardé et la fenêtre dit qu'il n'est pas dans la caisse.
- Annuler : le dernier paiement seulement, avec un motif ; l'échéance revient. L'entrée de caisse est retirée si cette caisse est encore ouverte ; sinon la fenêtre demande de noter une sortie si l'argent est rendu.
- Les abonnements ne sont pas mélangés aux ventes de tickets. L'onglet Abonnés donne le total reçu dans le mois.

## Profils

- Débit écrit `montant/descendant`, comme pour le hotspot ; adresse du routeur ; adresses des clients prises dans un pool existant. Une seule connexion par compte sur un nouveau profil (`only-one=yes`).
- Modifier n'envoie que ces champs ; un débit avec rafales est montré et gardé tel quel.
- Un changement vaut à la prochaine connexion de l'abonné : la fenêtre le dit.
- `default` et `default-encryption` ne se suppriment pas, ni un profil utilisé.

## Sécurité et fiabilité

- Chaque action relit la ligne visée avant d'agir. Confirmation avant suspendre, supprimer et déconnecter. Journal pour chaque action et chaque paiement.
- Paiement et entrée de caisse dans une même transaction.
- Aucun serveur PPPoE actif sur le routeur : l'écran le dit.

## Limites

- Un abonné déconnecté se reconnecte seul aussitôt ; pour le couper, il faut le suspendre.
- Un abonné en retard n'est pas coupé tant que le gérant ne le suspend pas.

## À vérifier sur un vrai MikroTik (RouterOS v6)

La documentation lue décrit RouterOS 7.

1. Le groupe `tapakila` du README, sans le droit `sensitive`, peut créer un compte et changer son mot de passe.
2. Suspendre un abonné connecté le coupe, et il ne revient pas.
3. L'entrée « Abonnement » apparaît dans la caisse avec le bon montant.
