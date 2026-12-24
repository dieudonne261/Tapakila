# Version publique : conception

Validée par le gérant le 24 décembre 2026 : Tapakila devient un logiciel **gratuit, pour tout le monde**. Version 0.3.0.

## But

Un gérant inconnu, avec son commerce, sa devise et son MikroTik, installe Tapakila et vend des tickets sans rien voir de Dede Services sur ses impressions.

## Approches

| Approche | Avis |
| --- | --- |
| **Un seul logiciel, réglé au premier lancement** (retenue) | Une version à maintenir ; Dede Services l'utilise comme les autres |
| Deux versions, une interne et une publique | Double travail à chaque correction |
| Clé de licence par PC | Utile seulement si le logiciel est vendu ; le gérant a choisi la gratuité |

## Règles

- **Premier lancement** : après la création du compte, un écran demande le nom du commerce, la devise et un logo facultatif. Il revient tant que le nom et la devise manquent.
- **Réglages › Commerce** : les trois choix se modifient. Le nom quitte Apparence et Tickets imprimés.
- **Logo** : PNG ou JPEG, choisi dans la fenêtre de Windows, réduit et gardé dans la base (donc dans les sauvegardes). Sans logo, le nom prend sa place sur les tickets et les rapports.
- **Devise** : texte libre de 1 à 8 caractères, avec des exemples proposés. Les devises sans centimes (Ar, FCFA…) n'acceptent que des nombres entiers ; les autres, deux décimales.
- **Caisse** : elle compte dans la devise du commerce, enregistrée à l'ouverture. Changer de devise est refusé tant qu'une caisse est ouverte. Les anciennes clôtures gardent la leur.
- Changer de devise change aussi celle des routeurs qui avaient l'ancienne. Les ventes déjà lues ne changent pas.
- Tickets payés non utilisés et fond proposé ne passent pas d'une devise à l'autre.
- **PC déjà installé** (un compte gérant existe) : il garde son nom, le logo Dede Services et l'ariary.
- **Conditions d'utilisation** : gratuit, sans garantie, non revendable. Livrées avec le logiciel et résumées dans Réglages (« À propos » n'est plus accessible depuis que le menu ⋯ est masqué).

## Bienvenue et nouveautés

Maquette validée par le gérant le 24 décembre 2026. Une même fenêtre à deux volets : à gauche un ticket sur sa feuille à découper, à droite le texte.

- **Bienvenue**, pour un nouveau commerce : trois étapes (routeur et nom du Wi-Fi, tarif, codes). Chaque étape faite remplit le ticket. Le bouton principal mène à la page de l'étape ; la fenêtre s'efface, puis revient une fois l'étape faite et tout dialogue fermé. Un tarif de Mikhmon compte. « Plus tard », × ou Échap la ferment pour de bon ; un clic à côté, non.
- **Nouveautés**, après une mise à jour : trois au plus, chacune encadrée sur le ticket. Une seule fois ; une version sautée montre quand même les siennes. Une version sans entrée dans `news.ts` ne montre rien.
- `settings.seenVersion` retient la dernière version vue ; vide, la bienvenue n'est pas terminée. Un PC déjà installé part de `0.2.0`.

## RouterOS 7

Lu dans la documentation de MikroTik (version 7.26) le 24 décembre 2026 :

- Les dates sont écrites `2026-12-24` : déjà prévu dans les scripts et la lecture des ventes.
- Une recherche sans résultat répond `!empty` : déjà prévu dans le client.
- **Mode de l'appareil** (`/system/device-mode`) : en mode `home`, celui des routeurs maison neufs, `hotspot` et `scheduler` sont coupés ; en mode `basic`, `hotspot` l'est. Une tâche ajoutée est alors créée désactivée, sans erreur : les tickets n'expireraient jamais. Tapakila lit ce mode au test de connexion et avant d'enregistrer un profil, refuse le profil et donne la commande à taper.
- Les droits `dude` et `tikapp` n'existent plus : le groupe se crée avec `policy=api,read,write`, valable sur les deux versions.

## Hors de cette version

Anglais, malgache, clé de licence, sauvegarde sur clé USB, tickets thermiques.

## Limites

RouterOS 7 est essayé avec un faux routeur ; il faut un essai sur un vrai avant de vendre. Un PC déjà installé par quelqu'un d'autre garde le logo Dede Services jusqu'à ce qu'il le retire dans Réglages.
