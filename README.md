# Tapakila

**Tickets Wi-Fi pour MikroTik.** Logiciel Windows de Dede Services pour gérer les hotspots MikroTik, en remplacement de Mikhmon. Il est écrit entièrement de zéro : il ne contient aucun code de Mikhmon.

Le lot 1 pose les fondations : fenêtre Windows 11 (Mica, thème clair ou sombre), compte gérant avec verrouillage automatique, routeurs enregistrés avec leur mot de passe chiffré, connexion suivie et reconnexion automatique. Le lot 2 est codé : l'écran **Profils** gère le débit, la validité, le prix et l'expiration sur chaque routeur, et lit les profils faits avec Mikhmon ; l'écran **Tickets** génère des lots de 1 à 500 tickets, repris après une coupure et annulables, et les imprime en planches A4 (Ctrl+P, textes dans **Réglages › Tickets imprimés**). Le lot 3 est codé : le **Tableau de bord** montre les connectés, le processeur, la mémoire et les alertes de chaque routeur, **Trafic** le débit en direct de ses interfaces, et l'écran **Connectés** les clients en ligne, les tickets désactivés et les appareils, et permet de déconnecter, désactiver ou réinitialiser un ticket. Le lot 4 est codé : l'écran **Ventes** copie les ventes des routeurs sur le PC et donne les rapports par jour, semaine et mois, avec export Excel et PDF ; l'écran **Caisse** calcule l'argent attendu dans le tiroir (fond, ventes, entrées, sorties), montre l'écart à la clôture et garde l'historique, imprimable. Le lot 5 est codé : l'écran **Réseau** laisse passer un appareil sans ticket ou le bloque, garde une adresse IP fixe à un appareil et supprime les cookies du hotspot ; l'écran **PPPoE** gère les comptes des abonnés, leurs profils, leurs échéances et leurs paiements, reliés à la caisse. Le lot 6 a commencé avec l'installateur Windows ; les mesures sur le PC de caisse, la reprise de Mikhmon et le guide suivent (voir `docs/cahier-des-charges.md`).

## Prérequis

- Windows 10 ou 11 (l'effet Mica demande Windows 11).
- Node.js 26 et npm 12.
- Un MikroTik sous RouterOS v6 avec le service API activé. Pour essayer sans matériel, le projet fournit un faux routeur.

## Installation

```powershell
npm install
```

Les scripts d'installation d'Electron et d'esbuild sont autorisés dans `package.json` (`allowScripts`). Si `npm run dev` répond ensuite « Electron failed to install correctly » (cela s'est produit avec npm 11), terminez l'installation d'Electron à la main :

```powershell
node node_modules/electron/install.js
```

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Lance l'application en développement, avec rechargement à chaud |
| `npm test` | Lance les tests |
| `npm run typecheck` | Vérifie les types |
| `npm run build` | Compile l'application dans `out/` |
| `npm run start` | Lance la version compilée |
| `npm run dist` | Vérifie, teste et crée l'installateur dans `dist/` |
| `npm run release` | Fait la même chose, puis publie la version sur GitHub |
| `npm run fake-router` | Démarre un faux MikroTik sur 127.0.0.1:8728 (port au choix : `npm run fake-router -- 8730`) |
| `npm run guide` | Refait le guide d'utilisation, `docs/guide/Guide-Tapakila.pdf` |

## Installer sur le PC de caisse

`npm run dist` crée `dist/Tapakila-Installation-<version>.exe`. Copiez ce fichier sur le PC (clé USB) et ouvrez-le : Tapakila s'installe pour le compte Windows ouvert, sans droits d'administrateur ni Internet, puis se lance.

- **Avertissement de Windows** : l'installateur n'est pas signé, SmartScreen peut afficher « Windows a protégé votre ordinateur ». Cliquez sur **Informations complémentaires**, puis **Exécuter quand même**. Seul un certificat de signature payant évite ce message.
- **Mise à jour** : automatique avec Internet (voir plus bas). Sans Internet, ouvrez le nouvel installateur par-dessus l'ancien. Les données sont gardées.
- **Désinstallation** : par les Paramètres de Windows. Les données restent dans `%APPDATA%\Tapakila`.
- La police Aptos n'entre jamais dans l'installateur. La construction s'arrête si un fichier à ne pas distribuer s'y trouve, ou si une bibliothèque a une licence à vérifier. Les licences sont livrées dans `resources\licences.txt`.

## Mises à jour automatiques

Tapakila cherche une nouvelle version sur les [Releases GitHub](https://github.com/dieudonne261/Tapakila/releases) 30 secondes après son ouverture, puis toutes les six heures. Il la télécharge seul et prévient. Le gérant clique sur **Réglages › Installer et redémarrer** quand il le veut : rien ne s'installe à la fermeture, car un PC éteint aussitôt après laisserait Tapakila à moitié installé.

Pour publier une version :

1. Augmentez `version` : `npm version 0.2.1 --no-git-tag-version`.
2. Commitez et poussez sur `main`.
3. `npm run release` : tests, installateur, puis publication. Une coupure d'Internet est attendue puis reprise ; en cas d'échec, relancez la même commande : la version reste invisible tant que tous les fichiers ne sont pas arrivés.

**Aucune clé GitHub dans le projet ni dans le logiciel.** Le dépôt est public : Tapakila lit les versions sans clé. La publication utilise la connexion de l'outil `gh` sur le PC de développement (`gh auth login`). Si le dépôt devient privé, les mises à jour s'arrêtent.

Qui contrôle le compte GitHub peut envoyer un programme sur tous les PC : activez la validation en deux étapes sur ce compte.

## Essayer sans routeur

1. Dans un premier terminal : `npm run fake-router`.
2. Dans un second : `npm run dev`.
3. Créez le compte gérant, puis ouvrez **Réglages › Routeurs › Ajouter un routeur** : adresse `127.0.0.1`, utilisateur `admin`, mot de passe vide.
4. « Tester la connexion » doit afficher « Connecté à MikroTik — RouterOS 6.49.18 (long-term), hAP ac2 ». Arrêtez le faux routeur avec Ctrl+C : le routeur passe « Hors ligne », puis revient seul quand vous le relancez.

Le faux routeur contient des profils d'exemple, visibles dans **Profils**. Il n'exécute pas les scripts : aucun ticket n'y expire.

## Essayer l'expiration sur un vrai routeur

À faire une fois par routeur, avant de vendre des tickets avec un profil enregistré par Tapakila :

1. Dans **Profils**, créez `Essai` avec une validité de 5 minutes.
2. Dans Winbox, créez un utilisateur hotspot avec ce profil, sans commentaire, et connectez un appareil avec lui.
3. Son commentaire doit devenir une date, 5 minutes plus tard. Après cette heure, il doit disparaître en 2 minutes environ. En cas de problème, l'erreur est dans **Log** de Winbox.

## Essayer l'écran Réseau sur un vrai routeur

La documentation de MikroTik ne dit pas ce qui arrive à un appareil déjà connecté. À vérifier une fois, avec un téléphone d'essai :

1. **Réseau › Accès** : bloquez le téléphone connecté. Il doit perdre Internet tout de suite, puis revoir la page de connexion quand vous supprimez l'accès.
2. **Réseau › Adresses** : « Garder cette adresse » doit afficher « Fixe ». Débranchez et rebranchez l'appareil : l'adresse doit être la même.
3. « Rendre automatique », puis rebranchez l'appareil : il doit retrouver une adresse.

## Essayer le PPPoE sur un vrai routeur

Le serveur PPPoE et son pool d'adresses se créent dans Winbox. À vérifier une fois :

1. **PPPoE › Nouvel abonné** doit créer le compte, et l'abonné doit se connecter. Si le routeur refuse le mot de passe pour manque de droits, notez le message : le groupe `tapakila` devra peut-être recevoir le droit `sensitive`.
2. Modifiez l'abonné en vidant son adresse IP fixe : elle doit disparaître dans Winbox.
3. **Suspendre** un abonné connecté : il doit être coupé et ne pas revenir.
4. **Encaisser** avec la caisse ouverte : l'entrée « Abonnement » doit apparaître dans **Caisse**.

## Guide d'utilisation

[docs/guide/Guide-Tapakila.pdf](docs/guide/Guide-Tapakila.pdf) : 38 pages A4 pour le gérant, à lire à l'écran ou à imprimer en noir et blanc.

- Texte : `scripts/guide/contenu.mjs`. Mise en page : `scripts/guide/mise-en-page.mjs`. Puis `npm run guide`, qui s'arrête en erreur si une page déborde.
- Captures : elles viennent de l'application installée (`npm run dist` d'abord) et de deux faux routeurs, avec des données inventées. Pour les refaire toutes, dans deux terminaux :

```
npx tsx scripts/guide/routeurs.ts
```

```
node scripts/guide/captures.mjs <nouveau-dossier> donnees
node scripts/guide/captures.mjs <nouveau-dossier> vues
```

## Où sont les données

Tout est dans `%APPDATA%\Tapakila`. Le logiciel s'appelait MikroDede : au premier lancement, le dossier `%APPDATA%\MikroDede` est renommé en `Tapakila` et la base `mikrodede.db` en `tapakila.db` (compte, routeurs et mots de passe compris). Si le renommage est impossible, l'ancien dossier reste utilisé.


| Dossier | Contenu |
| --- | --- |
| `data\tapakila.db` | Base SQLite : compte gérant, routeurs, réglages, lots de tickets avec leurs codes lisibles, ventes, caisses, échéances et paiements des abonnés, journal des actions |
| `backups\` | Une sauvegarde de la base par jour ; les 7 dernières sont gardées |
| `logs\tapakila.log` | Journal de l'application (erreurs, routeurs hors ligne, durée du démarrage) |

Les mots de passe des routeurs sont chiffrés par Windows : seul ce compte Windows, sur ce PC, peut les relire. Si la base est copiée sur un autre PC, les routeurs apparaissent hors ligne avec « Utilisateur ou mot de passe du routeur refusé » : ressaisissez leur mot de passe dans **Réglages › Routeurs › Modifier**.

## Préparer le MikroTik

Créez un utilisateur réservé à Tapakila, dans un groupe limité aux droits nécessaires, plutôt que d'utiliser `admin` (commandes RouterOS v6, dans le terminal de Winbox) :

```
/user group add name=tapakila policy=api,read,write,!local,!telnet,!ssh,!ftp,!reboot,!policy,!test,!winbox,!password,!web,!sniff,!sensitive,!romon,!dude,!tikapp
/user add name=tapakila group=tapakila password=UnMotDePasseLong
/ip service set api address=192.168.88.0/24
```

Adaptez l'adresse du réseau local : seuls les PC de ce réseau pourront alors joindre l'API.

Pour une connexion chiffrée (SSL), installez un certificat et activez `api-ssl` sur le port 8729, puis cochez « Connexion chiffrée (SSL) » dans Tapakila :

```
/certificate add name=tapakila-api common-name=tapakila-api days-valid=3650
/certificate sign tapakila-api
/ip service set api-ssl certificate=tapakila-api disabled=no port=8729
```

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `src/main` | Processus principal : base, compte, routeurs (API RouterOS), canaux IPC |
| `src/preload` | Pont sécurisé : la seule liste de fonctions visible par l'interface |
| `src/renderer` | Interface React + Fluent UI ; style décrit dans `docs/design/interface-windows11.md` |
| `src/shared` | Types, règles de validation et textes français communs |
| `migrations` | Schéma de la base, appliqué au démarrage |
| `scripts` | Outils de développement : faux routeur, contrôles de l'installateur |
| `resources` | Icône de l'application (fenêtre et barre des tâches) |
