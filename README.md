# Tapakila

**Tickets Wi-Fi pour MikroTik.** Un logiciel Windows gratuit pour vendre du Wi-Fi par tickets avec un routeur MikroTik : cybers, hôtels, cafés, zones Wi-Fi. Il est en français, travaille sans Internet et garde vos données sur votre PC.

- **Tickets** : lots de 1 à 500 codes, imprimés sur A4 avec le nom et le logo de votre commerce.
- **Profils** : débit, durée, prix et expiration. Ceux faits avec Mikhmon sont lus tels quels.
- **Connectés**, **Tableau de bord** et **Trafic** : clients en ligne, état des routeurs et débit en direct.
- **Ventes** : rapports par jour, semaine et mois, en Excel ou PDF.
- **Caisse** : l'argent attendu dans le tiroir, l'écart à la clôture, l'historique. Dans votre devise.
- **Réseau** et **PPPoE** : appareils sans ticket ou bloqués, adresses fixes, abonnés au mois et leurs paiements.
- **Données** : exporter et importer tout le commerce dans un seul fichier, pour changer de PC sans rien ressaisir.

**[Télécharger la dernière version](https://github.com/dieudonne261/Tapakila/releases/latest)** · **[Lire le guide (PDF)](docs/guide/Guide-Tapakila.pdf)** · Développeur : **[dede.is-a.dev](https://dede.is-a.dev/)**

Au premier lancement, Tapakila demande votre mot de passe, puis le nom, la devise et le logo de votre commerce. Une visite à voix haute présente ensuite chaque page dans une boutique d'exemple, puis une fenêtre vous guide jusqu'à votre premier ticket imprimé. Avant de vendre, faites les essais ci-dessous avec votre routeur : il a été mis au point avec un routeur simulé.

Tapakila est écrit entièrement de zéro et ne contient aucun code de Mikhmon.

## Conditions d'utilisation

Gratuit, y compris pour un commerce, et à partager librement. Il ne se vend pas, ne se redistribue pas modifié, et il est fourni sans garantie. Texte complet : [LICENSE.txt](LICENSE.txt). Éditeur : Dede Services.

## Prérequis, pour développer

- Windows 10 ou 11 (l'effet Mica demande Windows 11).
- Node.js 26 et npm 12.
- Un MikroTik sous RouterOS 6 ou 7 avec le service API activé. Pour essayer sans matériel, le projet fournit un faux routeur.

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
| `npm run fake-router` | Démarre un faux MikroTik sur 127.0.0.1:8728 (port au choix : `npm run fake-router -- 8730` ; RouterOS 7 : `-- 8730 7` ; routeur neuf encore bloqué : `-- 8730 7 maison`) |
| `npm run guide` | Refait le guide d'utilisation, `docs/guide/Guide-Tapakila.pdf` |

## Installer sur le PC de caisse

Téléchargez `Tapakila-Installation-<version>.exe` depuis la [dernière version](https://github.com/dieudonne261/Tapakila/releases/latest), ou créez-le dans `dist/` avec `npm run dist`. Copiez ce fichier sur le PC et ouvrez-le : Tapakila s'installe pour le compte Windows ouvert, sans droits d'administrateur ni Internet, puis se lance.

- **Avertissement de Windows** : l'installateur n'est pas signé, SmartScreen peut afficher « Windows a protégé votre ordinateur ». Cliquez sur **Informations complémentaires**, puis **Exécuter quand même**. Seul un certificat de signature payant évite ce message.
- **Mise à jour** : automatique avec Internet (voir plus bas). Sans Internet, ouvrez le nouvel installateur par-dessus l'ancien. Les données sont gardées.
- **Désinstallation** : par les Paramètres de Windows. Les données restent dans `%APPDATA%\Tapakila`.
- La police Aptos n'entre jamais dans l'installateur : Tapakila emploie celle que Microsoft 365 a posée sur le PC, sinon Google Sans. La construction s'arrête si un fichier à ne pas distribuer s'y trouve, ou si une bibliothèque a une licence à vérifier. Les licences sont livrées dans `resources\licences.txt`.

## Mises à jour automatiques

Tapakila cherche une nouvelle version sur les [Releases GitHub](https://github.com/dieudonne261/Tapakila/releases) 30 secondes après son ouverture, puis toutes les six heures. Il la télécharge seul, puis une fenêtre s'ouvre avec ses nouveautés. Le gérant choisit **Installer et redémarrer** ou **Plus tard** ; **Réglages** garde le bouton : rien ne s'installe à la fermeture, car un PC éteint aussitôt après laisserait Tapakila à moitié installé.

Pour publier une version :

1. Augmentez `version` : `npm version 0.3.2 --no-git-tag-version`. Écrivez ses nouveautés dans `nouveautes.txt`, cinq phrases au plus : c'est ce que montrera la fenêtre de mise à jour.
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

## Guide vocal

Le « ? », en haut à droite, lance une visite à voix haute de la page ouverte : 112 explications en français, une par composant, toujours affichées à l'écran. Pendant la visite, un clic sur une partie de l'écran donne son explication sans l'actionner. Les voix sont dans le logiciel : aucune connexion à Internet.

Au tout premier démarrage, la visite s'ouvre d'elle-même et enchaîne toutes les pages. Tant qu'il n'y a pas un routeur et un lot de tickets, elle montre une boutique d'exemple (`src/renderer/src/demo`), et le panneau l'écrit. Cette boutique vit dans l'interface seulement : rien n'est enregistré, aucun routeur n'est joint.

- Textes : `src/shared/i18n/fr-guide.ts`. Voix : `src/renderer/src/guide/voix`. Pour en changer une : [docs/guide/vocal/LISEZMOI.md](docs/guide/vocal/LISEZMOI.md).
- Voix de synthèse : [ElevenLabs](https://elevenlabs.io).

## Film du logo

Les écrans de départ montrent `src/renderer/src/assets/logo-boucle.mp4` : dix secondes en boucle, sans son. Le projet [HyperFrames](https://hyperframes.heygen.com) est dans `scripts/intro` (scène dans `lib/film.js`). Pour le refaire, avec ffmpeg installé :

```powershell
cd scripts/intro
npx hyperframes@0.10.68 render -o maitre.mp4 --crf 8
ffmpeg -y -i maitre.mp4 -an -vf "format=yuv420p,lutyuv=u=128:v=128" -c:v libx264 -preset slow -tune animation -crf 22 -g 300 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart ../../src/renderer/src/assets/logo-boucle.mp4
```

## Guide d'utilisation

[docs/guide/Guide-Tapakila.pdf](docs/guide/Guide-Tapakila.pdf) : 40 pages A4 pour le gérant, à lire à l'écran ou à imprimer en noir et blanc.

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

Tout est dans `%APPDATA%\Tapakila`. Le logiciel s'est d'abord appelé MikroDede : au premier lancement, le dossier `%APPDATA%\MikroDede` est renommé en `Tapakila` et la base `mikrodede.db` en `tapakila.db` (compte, routeurs et mots de passe compris). Si le renommage est impossible, l'ancien dossier reste utilisé.


| Dossier | Contenu |
| --- | --- |
| `data\tapakila.db` | Base SQLite : compte gérant, routeurs, réglages, logo du commerce, lots de tickets avec leurs codes lisibles, ventes, caisses, échéances et paiements des abonnés, journal des actions |
| `backups\` | Une sauvegarde de la base par jour ; les 7 dernières sont gardées |
| `logs\tapakila.log` | Journal de l'application (erreurs, routeurs hors ligne, durée du démarrage) |

**Réglages › Données › Exporter** enregistre tout dans un fichier `.tapakila` : une copie de la base, où les mots de passe des routeurs sont chiffrés avec celui du gérant. Les codes des tickets y restent lisibles. **Importer** remplace les données du PC par ce fichier, ou par une sauvegarde `.db` ; les données remplacées restent dans `backups\avant-import-….db`. Sur un PC neuf, « Importer mes données d'un autre PC » se trouve sur le premier écran.

**Réglages › Données › Réinitialiser** efface ces trois dossiers et la mémoire de l'interface, puis rouvre Tapakila comme au premier lancement. L'effacement se fait au redémarrage, avant l'ouverture de la base ; coupé au milieu, il reprend au suivant.

Les mots de passe des routeurs sont chiffrés par Windows : seul ce compte Windows, sur ce PC, peut les relire. Un fichier exporté les emporte ; si c'est la base elle-même qui est copiée sur un autre PC, les routeurs apparaissent hors ligne avec « Utilisateur ou mot de passe du routeur refusé » : ressaisissez leur mot de passe dans **Réglages › Routeurs › Modifier**.

## Préparer le MikroTik

Créez un utilisateur réservé à Tapakila, dans un groupe limité aux droits nécessaires, plutôt que d'utiliser `admin` (commandes valables sur RouterOS 6 et 7, dans le terminal de Winbox) :

```
/user group add name=tapakila policy=api,read,write
/user add name=tapakila group=tapakila password=UnMotDePasseLong
/ip service set api address=192.168.88.0/24
```

Les droits qui ne sont pas cités sont refusés. Adaptez l'adresse du réseau local : seuls les PC de ce réseau pourront alors joindre l'API.

### Routeur neuf sous RouterOS 7

MikroTik livre ses petits routeurs avec le hotspot et les tâches planifiées coupés ([documentation](https://manual.mikrotik.com/docs/system-information-and-utilities/device-mode/)). Une tâche ajoutée est alors créée désactivée, sans erreur : les tickets n'expireraient jamais. Tapakila le détecte au test de connexion et refuse d'enregistrer un profil. Pour débloquer le routeur, une seule fois :

```
/system/device-mode/update hotspot=yes scheduler=yes
```

Puis coupez et remettez son courant dans les 5 minutes. Un simple redémarrage annule la demande.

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
| `resources` | Icône de l'application, et logo gardé par les PC installés avant la version 0.3.0 |
