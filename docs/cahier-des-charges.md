# Cahier des charges : logiciel hotspot Dede Services

Dec 13, 2026 · @Dede Randria

Ce document décrit un logiciel Windows (Electron + Node.js, design Fluent) qui remplace Mikhmon v3 pour gérer les hotspots MikroTik de Dede Services, puis est devenu un logiciel gratuit, pour tout le monde (décision du 24 décembre 2026, `docs/superpowers/specs/2026-12-24-version-publique-design.md`). Les passages sur la vente du logiciel et la clé de licence restent ici pour mémoire.

## Contexte et objectifs

Dede Services exploite un cyber et des zones WiFi à Fénérive-Est (Madagascar). Aujourd'hui, la vente de tickets WiFi passe par Mikhmon v3 : une application PHP servie par Laragon et ouverte dans un navigateur.

Limites constatées avec Mikhmon :

- Les ventes sont stockées dans les scripts du routeur : historique fragile, rapports lents, perte possible en cas de reset.
- Les mots de passe des routeurs sont dans un fichier `config.php` à peine chiffré.
- Code ancien et en partie obscurci, interface difficile à faire évoluer.
- Pas de gestion de caisse ni de vue d'ensemble sur plusieurs routeurs.

Objectifs du nouveau logiciel :

1. Une application de bureau Windows, installable, utilisable hors ligne, au look natif Windows 11 (Fluent).
2. Gérer plus de 5 routeurs MikroTik (RouterOS v6) depuis un seul écran.
3. Garder un historique fiable des ventes et de la caisse dans une base locale.
4. Rester fluide sur un PC de caisse modeste (moins de 4 Go de RAM).
5. Être prêt à devenir un produit vendable : code propre, écrit de zéro, sans dépendre de Mikhmon.

## Périmètre

La version 1 couvre les huit modules demandés, pour un seul utilisateur (le gérant), en français, sur PC Windows uniquement.

| Élément | Version 1 | Plus tard (version vendable) |
| --- | --- | --- |
| Tickets : génération, impression A4 | Oui | Modèles thermiques 58/80 mm, QR code |
| Profils et tarifs | Oui | — |
| Connectés en direct | Oui | — |
| Ventes et rapports | Oui | Export comptable |
| Caisse : ouverture, clôture, écarts | Oui | Plusieurs caissiers |
| Trafic et état des routeurs | Oui | Alertes par notification |
| IP bindings, DHCP, cookies | Oui | — |
| PPPoE (abonnés) | Oui | Facturation mensuelle |
| Utilisateurs du logiciel | Un seul compte (gérant) | Comptes et rôles (gérant, caissier) |
| Langue | Français | Malgache, anglais |
| Paiement | Espèces | Mobile money (MVola, Orange Money, Airtel Money) |
| Accès | PC Windows seulement | Accès depuis téléphone sur le WiFi local |
| Licence | Usage interne | Clé de licence, installateur pour clients |

Hors périmètre : accès par Internet hors du réseau local, application mobile, portail captif (la page de connexion WiFi reste celle du routeur).

## Utilisateurs et contraintes

Le logiciel doit tourner confortablement sur un PC de caisse Windows 10/11 avec moins de 4 Go de RAM, sans Internet.

| Contrainte | Valeur | Conséquence |
| --- | --- | --- |
| Utilisateur | Le gérant seul | Un compte protégé par mot de passe ; rôles prévus dans la base mais pas affichés en V1 |
| Poste | Windows 10/11, moins de 4 Go de RAM | Budget mémoire strict (voir Performance) ; Electron 64 bits ; pas de Windows 7/8 |
| Routeurs | Plus de 5 MikroTik, RouterOS v6 | API classique sur le port 8728 (8729 en SSL) ; pas d'API REST (réservée à RouterOS v7) |
| Réseau | Local, Internet absent ou instable | Tout fonctionne hors ligne : aucune police, icône ou script chargé depuis Internet |
| Impression | Imprimante A4, planches de tickets | Impression par Chromium intégré, aperçu avant impression |
| Paiement | Espèces | Le montant d'une vente = prix du profil ; pas de passerelle de paiement |
| Langue | Français | Textes dans des fichiers de traduction dès le départ, pour ajouter le malgache plus tard |
| Apparence | Suit le thème clair/sombre de Windows | Bascule automatique quand Windows change de thème |

Point important : le PC peut être éteint la nuit. Tout ce qui doit continuer sans lui (expiration des tickets, déconnexion des clients) reste exécuté par le routeur, via les scripts de profil et le planificateur RouterOS.

## Fonctions par module

Chaque module agit sur le routeur choisi dans la barre du haut, ou sur tous les routeurs quand l'écran le permet (tableau de bord, rapports).

### 0. Routeurs et connexion

- Ajouter, modifier, supprimer un routeur : nom, adresse IP, port API, utilisateur, mot de passe, nom du hotspot, devise.
- Tester la connexion avant d'enregistrer ; état visible en permanence (connecté, hors ligne, dernière réponse).
- Reconnexion automatique avec délai croissant (5 s, 15 s, 60 s) quand un routeur ne répond plus.
- Importer les profils et utilisateurs existants d'un routeur déjà géré par Mikhmon, sans les modifier.

### 1. Tickets : génération et impression

- Générer de 1 à 500 tickets : profil, longueur et type de code (chiffres, lettres, mélange), préfixe, limite de temps, limite de données, commentaire de lot.
- Mode « code = mot de passe » ou « utilisateur + mot de passe ».
- Chaque lot est enregistré dans la base locale (date, routeur, profil, quantité, prix unitaire) avant l'envoi au routeur.
- Envoi au routeur par paquets, avec barre de progression ; un échec partiel affiche les codes non créés et permet de relancer.
- Impression A4 en planches : modèle HTML au choix, aperçu, choix du nombre de tickets par page, réimpression d'un lot.
- Les tickets imprimés reprennent le logo noir et blanc Dede Services.

### 2. Profils et tarifs

- Liste, création, modification et suppression des profils hotspot : débit, utilisateurs simultanés, validité, prix de vente.
- Mode d'expiration (supprimer, notifier, avec ou sans enregistrement) appliqué par un script de profil sur le routeur.
- Copier un profil vers plusieurs routeurs en une action.

### 3. Connectés en direct

- Liste des utilisateurs actifs : code, adresse IP et MAC, temps de session, données utilisées, temps restant.
- Actualisation automatique toutes les 10 s, mise en pause quand la fenêtre est cachée.
- Actions : déconnecter, désactiver, réinitialiser un ticket ; recherche et filtre par profil.
- Hosts : liste, suppression.

### 4. Ventes et rapports

- Une vente est comptée à la première connexion du ticket (comme Mikhmon), et enregistrée aussi dans la base locale.
- Rapports par jour, semaine, mois, routeur et profil : nombre de tickets, montant, comparaison avec la période précédente.
- Export Excel (.xlsx) et PDF.
- Les données restent dans la base même si le routeur est réinitialisé.

### 5. Caisse

- Ouverture de caisse avec fond de caisse.
- Pendant la journée : total attendu calculé à partir des ventes.
- Clôture : saisie du montant compté, écart affiché (manque ou surplus), commentaire.
- Historique des clôtures et des écarts, imprimable.

### 6. Trafic et état des routeurs

- Tableau de bord : pour chaque routeur, état, CPU, mémoire, temps de fonctionnement, nombre de connectés.
- Graphique du débit montant et descendant d'une interface, en direct.
- Alerte visible quand un routeur passe hors ligne ou dépasse 90 % de CPU.

### 7. Réseau avancé

- IP bindings : liste, ajout (bypass, bloqué), activation, désactivation, suppression.
- Baux DHCP : liste, recherche, conversion en bail statique.
- Cookies hotspot : liste, suppression.

### 8. PPPoE (abonnés)

- Secrets PPPoE : création, modification, activation, désactivation.
- Profils PPP : débit, adresses.
- Connexions PPPoE actives, déconnexion.
- Suivi des abonnés : date d'échéance, montant mensuel, abonnés en retard.

## Interface Fluent

L'interface reprend le langage visuel de Windows 11 (Fluent 2) avec la bibliothèque Fluent UI React v9 de Microsoft, en noir et blanc pour rester cohérente avec la marque Dede Services.

- **Fenêtre** : effet Mica sous Windows 11 (fond uni sous Windows 10), barre de titre intégrée avec les boutons natifs réduire, agrandir et fermer.
- **Thème** : clair ou sombre selon le réglage de Windows, bascule automatique. Couleur d'accent neutre (noir en clair, blanc en sombre) ; rouge, vert et orange réservés aux états (erreur, succès, alerte).
- **Police** : Segoe UI Variable, déjà installée dans Windows. **Icônes** : Fluent System Icons, intégrées au logiciel.
- **Navigation** : menu latéral repliable (Tableau de bord, Tickets, Profils, Connectés, Ventes, Caisse, Trafic, Réseau, PPPoE, Réglages) ; sélecteur de routeur et état de connexion en haut.
- **Tableaux** : DataGrid Fluent avec tri, recherche, colonnes redimensionnables et affichage virtualisé pour les longues listes.
- **Formulaires** : libellés au-dessus des champs, validation immédiate, action principale à droite (Générer, Enregistrer, Imprimer).
- **Retours** : notifications discrètes en bas à droite, fenêtre de confirmation pour toute suppression.
- **Clavier** : Ctrl+G générer, Ctrl+P imprimer, F5 actualiser, Ctrl+K recherche globale ; focus clavier toujours visible.
- **Accessibilité** : contraste AA minimum, texte de 14 px au moins, compatible avec le Narrateur de Windows.
- **Taille d'écran** : utilisable dès 1280 × 720 (écran de caisse), mise en page qui s'adapte jusqu'au plein écran.

## Architecture technique

Toute la logique (routeurs, base, impression) tourne dans le processus principal Node.js ; l'interface ne fait qu'afficher et demander, via un canal IPC sécurisé.

&#91;embedded content: architecture · interface, pont IPC, processus principal, routeurs, base, imprimante\]

L'interface ne voit ni les mots de passe ni les routeurs : elle demande au processus principal, qui garde une connexion par routeur et écrit chaque vente dans SQLite.

| Couche | Choix | Rôle |
| --- | --- | --- |
| Application | Electron (version stable courante), 64 bits | Fenêtre Windows, installateur, mises à jour |
| Langage | TypeScript partout | Moins d'erreurs, code plus facile à reprendre et à vendre |
| Interface | React + Fluent UI React v9, empaqueté avec Vite | Écrans, tableaux, formulaires |
| Pont | Script preload + `contextBridge` | Expose une liste fermée de fonctions à l'interface |
| Routeurs | Bibliothèque npm d'API RouterOS (ex. `node-routeros`), une connexion ouverte par routeur | Lecture et écriture sur les MikroTik (RouterOS v6) |
| Base de données | SQLite via `better-sqlite3`, mode WAL | Ventes, lots de tickets, caisse, abonnés, réglages |
| Tâches lourdes | `worker_threads` | Exports Excel/PDF, génération de gros lots, sans figer l'interface |
| Impression | `webContents.print` sur une fenêtre cachée, modèles HTML | Planches A4 de tickets, rapports, clôtures de caisse |
| Secrets | `safeStorage` d'Electron (chiffrement Windows) | Mots de passe des routeurs et du compte gérant |
| Empaquetage | electron-builder, installateur NSIS | Fichier `.exe` d'installation, mise à jour depuis un dossier ou un serveur |

Organisation du code :

```
dede-hotspot/
  src/main/        services : routeurs, base, impression, caisse, IPC
  src/preload/     pont sécurisé vers l'interface
  src/renderer/    écrans React + Fluent UI
  src/shared/      types et règles communs (calcul des prix, formats)
  templates/       modèles HTML des tickets et rapports
  migrations/      évolutions du schéma SQLite
```

Règle de conception : un service par domaine (RouterService, TicketService, SalesService, CashService…), chacun testé seul avec des tests automatiques, sans dépendre de l'interface.

## Performance et fiabilité

Les objectifs ci-dessous sont mesurés sur le PC de caisse réel (moins de 4 Go de RAM) avant chaque livraison.

| Mesure | Objectif |
| --- | --- |
| Démarrage jusqu'au tableau de bord | 4 s maximum |
| Mémoire utilisée par le logiciel | 300 Mo maximum en usage normal |
| Changement d'écran | 300 ms maximum |
| Génération de 500 tickets sur un routeur | 20 s maximum, interface toujours utilisable |
| Rapport mensuel tous routeurs (1 an de données) | 1 s maximum |
| Actualisation des connectés | Toutes les 10 s, en pause quand la fenêtre est réduite |

Règles pour tenir ces objectifs :

- Une seule fenêtre et un seul processus d'interface ; pas de bibliothèque lourde inutile.
- Une connexion ouverte et réutilisée par routeur, une file de requêtes par routeur, délai d'attente de 5 s.
- Ne demander au routeur que les champs utiles ; ne redessiner une liste que si elle a changé.
- Tableaux virtualisés : seules les lignes visibles sont dessinées.
- Index SQLite sur la date, le routeur et le profil ; calculs des rapports faits dans la base.

Fiabilité, en tenant compte des coupures de courant :

- Base SQLite en mode WAL et écritures en transaction : pas de base corrompue après une coupure.
- Sauvegarde automatique quotidienne de la base (7 dernières gardées) et sauvegarde manuelle sur clé USB.
- Un routeur hors ligne n'empêche jamais de travailler sur les autres.
- Journal d'erreurs consultable dans Réglages, pour le dépannage.

## Sécurité

Les mots de passe ne sont jamais stockés en clair, et l'interface n'a aucun accès direct aux routeurs ni aux fichiers.

- Compte gérant : mot de passe haché (bcrypt ou argon2), verrouillage automatique après 10 minutes d'inactivité.
- Mots de passe des routeurs chiffrés par Windows (`safeStorage`), jamais affichés ni exportés.
- Electron durci : `contextIsolation` activé, `nodeIntegration` et `webviewTag` désactivés, sandbox active, politique de sécurité du contenu (CSP) stricte, aucune page distante chargée.
- L'interface n'appelle qu'une liste fermée de fonctions IPC ; chaque appel est vérifié côté Node (types, valeurs autorisées).
- Connexion API en SSL (port 8729) quand le routeur le permet ; recommandation d'un utilisateur RouterOS dédié avec les seuls droits nécessaires.
- Journal des actions sensibles : suppression de tickets ou de profils, clôture de caisse avec écart, modification d'un routeur.
- Sauvegardes de la base chiffrées si elles sortent du PC (clé USB).

## Licence et commercialisation

Pour pouvoir vendre le logiciel sous la marque Dede Services, il est écrit entièrement de zéro, sans reprendre de code de Mikhmon.

- Mikhmon v3 est sous licence GPL v2 : un logiciel qui en reprend du code doit lui aussi être distribué sous GPL, avec son code source. Reproduire ses fonctions (générer des tickets, lire les connectés) est libre ; copier son code ne l'est pas.
- Les bibliothèques utilisées (Electron, React, Fluent UI, SQLite, bibliothèque RouterOS) doivent avoir des licences qui permettent la vente (MIT, Apache 2.0 ou équivalent) ; la liste est vérifiée avant la première vente.
- Modèles de tickets : seuls les modèles créés par Dede Services sont fournis.
- Prévu dès la V1 pour la future version commerciale : nom et logo du client configurables, clé de licence par PC (vérifiée hors ligne), traductions dans des fichiers séparés.
- À faire avant la vente : choisir le nom du produit, vérifier qu'il est libre, rédiger les conditions d'utilisation.

## Planning par lots

Le projet se livre en 6 lots ; la caisse peut passer au nouveau logiciel après le lot 4, environ 10 semaines après le démarrage, Mikhmon restant disponible en secours jusque-là.

&#91;embedded content: planning par lots · 6 lots, environ 14 semaines\]

Durées estimées pour un développeur à temps plein ; chaque lot se termine par un essai sur le PC de caisse.

1. **Fondations et routeurs** : projet Electron + TypeScript, fenêtre Fluent (Mica, thème Windows), base SQLite, compte gérant, gestion et connexion des routeurs.
2. **Tickets, impression, profils** : génération par lots, planches A4, modèles HTML, profils et tarifs.
3. **Connectés et tableau de bord** : utilisateurs actifs, hosts, état des routeurs, graphique de trafic.
4. **Ventes, rapports, caisse** : enregistrement des ventes, rapports et exports, ouverture et clôture de caisse.
5. **Réseau avancé et PPPoE** : IP bindings, DHCP, cookies, secrets et profils PPPoE, suivi des abonnés.
6. **Tests, installateur, migration** : mesures de performance, installateur `.exe`, import des données depuis Mikhmon, guide d'utilisation.

## Points à décider

- [ ] Échéance : la date donnée (13 décembre 2026) est aujourd'hui ; fixer une date réaliste pour la V1 en caisse, environ 10 semaines après le démarrage.
- [ ] Qui développe : seul, avec Claude, ou un prestataire ? Les durées du planning en dépendent.
- [x] Moment où une vente est comptée : à la première connexion du ticket, comme Mikhmon (validé le 24 décembre 2026).
- [ ] RouterOS v7 : pris en charge depuis la version 0.3.0, essayé avec un faux routeur ; à confirmer sur un vrai.
- [x] Modèles de tickets A4 : les deux modèles Dede Services de Mikhmon, 18 tickets par page (normal) et 40 (petit).
- [x] Gratuit ou payant : gratuit, pour tout le monde (24 décembre 2026). Nom gardé : Tapakila.
- [ ] Effet Mica : prévu dès la V1, à désactiver si le PC de caisse est trop lent.
