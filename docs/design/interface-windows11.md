# Interface Tapakila : menu à plat, pages dans un grand panneau arrondi

Ce document fixe le style de l'interface pour tous les lots. Disposition reprise du logiciel L'Avocatier : la fenêtre a un fond uni (ou Mica) qui porte la barre de titre et le menu latéral, à plat, sans cadre ; à droite, un grand panneau blanc arrondi porte les pages. Les contrôles sont ceux de Fluent UI (Microsoft). Couleur d'accent noire en clair, blanche en sombre (cahier des charges) : le vert de L'Avocatier n'est pas repris, le vert reste réservé à l'état « en ligne ».

## Thème

Le gérant choisit **Système**, **Clair** ou **Sombre** (Réglages › Apparence, menu Affichage › Thème, ou la barre d'état). Le choix est enregistré dans la base (`settings.theme`) et appliqué par `nativeTheme.themeSource` : la fenêtre, ses boutons natifs et l'interface changent ensemble. « Système » suit le réglage de Windows.

## Logo

Un ticket dont le signal Wi-Fi est découpé, en noir et blanc. Kit et guide d'usage : `D:\Code\Logo\Logo\TAPAKILA-logo` (`GUIDE-Tapakila.md`). Composant `BrandMark`, tracés repris du kit dans `src/renderer/src/brand/tapakila-logo.ts`.

- Le ticket seul, sans marge ; sa hauteur fixe la taille : 22 px dans la barre de titre. Les écrans de départ le montrent en grand, dans le film.
- Trois arcs dès 22 px de haut (32 px sur la grille du kit) ; en dessous, la version réduite à deux arcs plus épais.
- Noir en thème clair. En thème sombre, la version blanche du kit, aux découpes élargies : jamais le noir simplement inversé.
- Le violet du kit n'est pas repris : l'accent reste noir ou blanc.
- Icône de la fenêtre et de la barre des tâches : `resources/icon.ico`, tuile noire du kit (`02-app-icon`), de 16 à 256 px, en version réduite jusqu'à 40 px.
- Les tickets et les rapports portent le logo du commerce, choisi dans Réglages › Commerce, ou son nom seul. Le logo Dede Services (Dd, `resources/logo-dede-services.png`) ne sert plus qu'aux PC installés avant la version 0.3.0.

## Ticket en image

`TicketSheet` montre un ticket sur sa feuille à découper (fenêtres de bienvenue et de nouveautés). C'est du papier : blanc dans les deux thèmes, en Segoe UI et Consolas comme à l'impression, avec du texte à 12 px, seule exception à la règle des 14 px. Il est caché aux lecteurs d'écran : tout ce qu'il montre est dit à côté. Gris : pas encore rempli. Cadre noir : zone désignée.

## Couleurs

Exposées en variables CSS (`--win-*`) par `src/renderer/src/win11.ts`.

| Rôle | Clair | Sombre | Emploi |
| --- | --- | --- | --- |
| Fond de fenêtre | `#F3F3F3` (90 %) | `#1C1C1E` (90 %) | Barre de titre, menu latéral ; Mica passe légèrement au travers |
| Panneau / carte | `#FFFFFF` | `#232326` | Grand panneau des pages, cartes, tableaux |
| Bordure | `#E3E3E3` | `#333338` | Contour du panneau et des cartes ; pas d'ombre |
| Séparateur | `#EBEBEB` | `#2E2E33` | Traits dans les cartes |
| Fond de barre de progression | `#E6E6E6` | `#3A3A3F` | Disponibilité des routeurs |
| Survol / sélection | `#0000000A` / `#00000012` | `#FFFFFF0D` / `#FFFFFF17` | Entrées du menu, encart des routeurs |
| Texte secondaire | `#5C5C5C` | `#A3A3A8` | Descriptions ; contraste AA dans les deux thèmes |
| Courbes | `#257DE0`, `#F47230` | `#338CED`, `#E76624` | Débit descendant (plein), montant (pointillé) |
| Accent | `#000000` | `#FFFFFF` | Bouton principal, trait de la page ouverte, barres de progression, focus |
| États | succès `#0F7B0F`, alerte `#9D5D00`, erreur `#C42B1C` | `#6CCB5F`, `#FCE100`, `#FF99A4` | En ligne, connexion, hors ligne, erreurs |

## Coins arrondis

Plus la surface est grande, plus le coin est rond.

| Surface | Coin |
| --- | --- |
| Boutons, champs, listes déroulantes, entrées du menu, pastilles d'icône | 6 px (`borderRadiusMedium` de Fluent) |
| Menus déroulants | 8 px |
| Cartes (indicateurs, routeurs, réglages, tableaux) | 10 px |
| Grand panneau des pages, dialogues | 12 px |

## Typographie

**Aptos (facultative)** : si `aptos.ttf`, `aptos-semibold.ttf` et `aptos-bold.ttf` sont présents dans `src/renderer/src/assets/fonts`, l'interface s'affiche en Aptos (`src/renderer/src/aptos.ts`). Sinon, elle prend l'Aptos que Microsoft 365 a posée sur le PC (`src/main/fonts/aptos.ts`), et à défaut Google Sans. C'est une police de Microsoft, dont la licence n'autorise pas la distribution dans un logiciel : ces fichiers sont ignorés par Git et `npm run dist` les laisse hors de l'installateur. `npm run build` les copie dans `out/` : ne pas distribuer ce dossier.

**Google Sans**, intégrée au logiciel (licence libre SIL OFL 1.1, utilisable dans un logiciel vendu) : paquet `@fontsource-variable/google-sans`, déclarée dans `src/renderer/src/fonts.css`. Seuls l'alphabet latin et ses extensions sont embarqués (57 Ko), en graisse variable de 400 à 700 ; Segoe UI ne sert qu'en secours. Elle remplace Segoe UI Variable, prévue par le cahier des charges. Ne pas utiliser les fichiers « Product Sans » qu'on trouve en ligne : cette police reste réservée à Google. **Tout le texte fait 14 px au moins** (cahier des charges) : corps, descriptions, menus, barre d'état, info-bulles, aides et erreurs sous les champs. Seul le nom de l'application dans la barre de titre de l'écran de connexion est en 12 px, comme dans Windows.

| Niveau | Taille / interligne | Graisse |
| --- | --- | --- |
| Titre de page (« Bonjour … » sur le tableau de bord) | 32 / 40 | Semibold |
| Chiffre d'un indicateur | 32 / 40 | Semibold |
| Sous-titre de page, entrées du menu | 16 / 22 | Regular (Semibold pour la page ouverte) |
| Nom d'un routeur sur sa carte | 16 / 22 | Semibold |
| Titre de groupe, fil d'Ariane | 14 / 20 | Semibold / Regular |
| Corps, descriptions, tableaux, menus, barre d'état | 14 / 20 | Regular |

## Disposition

```
 [Logo]                      [ Cyber 1                ▾ ] ● En ligne  il y a 3 s           ☾ 🔒    — □ ×   ← 48 px
  ☰                    ╭───────────────────────────────────────────────────────────────────────╮
  Activité             │  Bonjour Dede                                     [+ Ajouter un routeur] │
 ▌⌂ Tableau de bord    │  vendredi 18 décembre 2026, un routeur hors ligne                      │
   Connectés           │  ╭────────────╮ ╭────────────╮ ╭────────────╮                          │
   Trafic              │  │ En ligne   │ │ Hors ligne │ │ Disponib.  │   indicateurs            │
  Gestion              │  ╰────────────╯ ╰────────────╯ ╰────────────╯                          │
   Tickets …           │  Routeurs                                                              │
  Configuration        │  ╭──────────────────────────────────────────────────────────────────╮  │
   Réseau, PPPoE       │  │ carte d'un routeur                                               │  │
  ╭ Routeurs ────────╮ │  ╰──────────────────────────────────────────────────────────────────╯  │
  │ 1 sur 2 en ligne │ │                                                                        │
  ╰──────────────────╯ │                                                                        │
   ⚙ Réglages          │                                                                        │
  (GT) Gérant Test     ╰───────────────────────────────────────────────────────────────────────╯
```

- **Barre de titre (48 px)** : logo seul à gauche, sans menus texte. Le champ du routeur choisi est **centré sur toute la largeur de la fenêtre** (boutons natifs compris) ; son état et sa dernière réponse sont accrochés à sa droite sans décaler le champ. À droite : visite guidée (« ? »), bascule clair / sombre et verrouillage (Ctrl+L).
- **Menu latéral** : sur le fond, sans cadre. Bouton ☰ en haut (Ctrl+B) ; déplié (260 px) avec les titres de groupe **Activité**, **Gestion**, **Configuration** (32 px), ou replié (64 px, icônes seules avec info-bulle) où chaque titre devient un petit trait de 24 px centré sur les icônes (bande de 17 px : 8 + 1 + 8). Écart régulier : 42 px entre deux pages d'un groupe, 8 px + en-tête entre deux groupes. Page ouverte : trait d'accent de 3 px au bord gauche, icône et texte appuyés. En bas : encart des routeurs (masqué si la fenêtre fait moins de 820 px de haut), Réglages, puis le gérant (avatar à initiales, nom, entreprise). L'état replié ou déplié est gardé d'une session à l'autre.
- **Zone de travail** : grand panneau arrondi à 8 px du bord droit (et du bas sans barre d'état). Chaque page commence par un en-tête (fil d'Ariane pour les sous-pages, grand titre, sous-titre, actions à droite), puis son contenu **sur toute la largeur**, sans largeur maximale. Les grilles de cartes s'étirent (`auto-fit`).
- **Écrans de départ** (création du compte, commerce, connexion ; code dans `src/renderer/src/start`) : même charpente que l'application. À gauche (46 %), le film du logo, sur fond noir dans les deux thèmes ; à droite, le formulaire dans le panneau des pages. Au lancement, le film occupe toute la fenêtre, puis se range.
  - **Morphing** : View Transitions de Chromium (`morph.ts`, règles dans `global.css`). Les noms vont par paires : `start-stage` (film → menu), `start-panel` (formulaire → pages), `start-avatar` (disque du gérant → bas du menu), `start-step` (pastille de l'étape). 640 ms ; immédiat si Windows a désactivé ses animations, ou si la fenêtre n'est pas au premier plan (verrouillage).
  - Sous le formulaire, le site du développeur (`SiteLink`), discret. Sur le premier écran, « Importer mes données d'un autre PC » sous le bouton principal.
  - **Film** : 10 s à 60 images par seconde, la dernière image est la première. Projet HyperFrames dans `scripts/intro`.
- **Guide vocal** (« ? » de la barre de titre, code dans `src/renderer/src/guide`) : une voix explique la page ouverte, composant par composant. Elle ne démarre seule qu'une fois, au tout premier démarrage : la visite enchaîne alors toutes les pages, avant la fenêtre de bienvenue. Le composant expliqué reste éclairé, le reste s'assombrit (noir à 50 %). Panneau de 352 px dans le coin qui ne cache pas le composant : titre (17 px), texte (15 px), place dans la page, et trois boutons ; l'anneau du bouton du milieu se remplit pendant que la voix parle. Tant que le guide est ouvert, un clic explique au lieu d'agir ; seuls le menu, le « ? » et le panneau répondent.
  - **Boutique d'exemple** (`src/renderer/src/demo`) : sans routeur ni lot de tickets, la visite montre des données inventées, et le panneau écrit « Données d'exemple » sous le numéro de l'étape. `api.ts` remplace alors le processus principal pour les routeurs, les tickets, les ventes et la caisse ; toute écriture y est refusée. Les prix suivent la devise du commerce.
  - Étiquettes : `data-guide="page.composant"` sur ce qui est expliqué, `data-guide-go` sur les seuls éléments que le guide peut actionner lui-même (onglets, boutons qui ouvrent une fenêtre). Jamais sur un bouton qui change quelque chose ; `steps.test.ts` le vérifie.
  - Mouvement : la lumière glisse comme un ressort sans rebond (`glide.ts`, environ 350 ms) et garde sa vitesse si la cible change ; le panneau s'étire et change de coin en 360 ms ; le texte arrive du côté où l'on va. Tout est immédiat si Windows a désactivé ses animations.
- **Mise à jour** (`src/renderer/src/update`) : fenêtre à deux volets, ouverte d'elle-même quand la nouvelle version est téléchargée, après 4 s sans clavier ni clic et jamais par-dessus une autre fenêtre. À gauche, sur le noir du film, le ticket du logo porte le numéro de version, dont les chiffres tournent de l'ancien au nouveau. « Plus tard » la repousse à la prochaine ouverture de Tapakila. Ses phrases viennent de `nouveautes.txt`.
- **Barre d'état et menu ⋯** : retirés de l'écran pour l'instant (composants `StatusBar`, `MoreMenu`, `AboutDialog` gardés dans le code). Quitter : bouton × ou Alt+F4.

## Composants

- `Page` : en-tête (fil d'Ariane, titre, sous-titre, actions) + contenu pleine largeur.
- Indicateur (tableau de bord) : icône et libellé, grand chiffre, barre de progression facultative, détail.
- `RouterPage` : parties communes des pages d'un routeur (Connectés, Réseau, PPPoE) : dernière lecture et Actualiser (F5), hors ligne, liste vide, aucun routeur.
- `ListGrid` : tableau triable ; petite fenêtre : il défile en largeur plutôt que d'abréger. `CellText` : texte sur une ligne, lu en entier au survol, description facultative en 14 px. Ne pas écrire de description avec `TableCellLayout` seul : Fluent la met en 12 px.
- `SettingsCard` : icône 24 px, titre, description, contrôle à droite ; cliquable avec un chevron quand elle mène à une sous-page. Cartes d'un groupe espacées de 6 px.
- `StatusText` : état d'un routeur, toujours icône colorée + texte (« En ligne », « Connexion… », « Hors ligne »).
- Connexion : écran du type ouverture de session Windows (logo dans un disque, nom, gérant, mot de passe avec la flèche).
- Mouvement : voir la section suivante.

## Mouvement

Le mouvement répond aux gestes du gérant ; rien ne bouge tout seul en boucle, sauf le film des écrans de départ. Courbes de Fluent (`curveDecelerateMax` pour ce qui arrive, `curveEasyEase` pour ce qui se transforme).

| Moment | Mouvement | Durée |
| --- | --- | --- |
| Changement de page | la page apparaît en grossissant légèrement (98,5 % → 100 %), sans jamais déborder du panneau | 320 ms |
| Repli / dépli du menu (☰, Ctrl+B) | la largeur glisse, les icônes restent en place, les libellés s'effacent puis reviennent | 260 ms (libellés 120 / 200 ms) |
| Page ouverte dans le menu | le trait d'accent se déploie depuis son centre | 260 ms |
| Barres de progression | remplissage à l'arrivée, glissement quand la valeur change | 700 / 500 ms |
| Survol (menu, cartes cliquables) | fondu du fond | 150 ms |
| Fenêtres (`useDialogMotion`) | elles s'agrandissent depuis le bouton cliqué, puis s'effacent vers lui ; le clavier revient à ce bouton | Fluent à l'ouverture, 180 ms à la fermeture |
| Menus et listes | ouverture de Fluent ; fondu à la fermeture | 110 ms |
| Numéro de version (mise à jour) | le ticket se retourne, puis les chiffres tournent | 760 ms, puis 900 ms |
| Notifications | transitions natives de Fluent | — |

Toute fenêtre est retirée d'un coup par React quand elle se ferme (pas de `open={false}`) : `useDialogMotion` la remet à l'écran le temps de l'effacer. L'application répond déjà.

Si Windows a désactivé les effets d'animation (`prefers-reduced-motion`), tous les mouvements deviennent instantanés (`global.css`).

## Vérifications avant de livrer un écran

- Regarder en clair et en sombre, à 1280 × 720 et à 1024 × 640 (plus petite fenêtre permise).
- Regarder **en Google Sans** : un poste de développement qui a Aptos ne montre pas la police de la version distribuée, plus large.
- Tout ce que Chromium dessine lui-même doit suivre le thème : `color-scheme` pour les champs date et nombre (`global.css`), `scrollbarColor` partout où `scrollbarWidth` est employé.
- Libellés cachés de Fluent en français : `expandIcon` de `Combobox`, `dismiss` de `SearchBox`.
- Texte à 4,5:1 de contraste au moins, cibles de 24 px au moins.

## Ce qu'on s'interdit

- Largeur maximale sur les pages, marges qui laissent un vide à droite.
- Coins carrés, ou un même coin sur toutes les surfaces quelle que soit leur taille.
- Couleurs vives hors des états (le vert de L'Avocatier compris), dégradés, ombres. Seule exception : le panneau du guide vocal, posé par-dessus toute l'application (`win.shadowFloat`).
- Couleur seule pour porter une information.
- Texte sous 14 px.
- Icônes d'autres familles que Fluent System Icons, emojis.
- Texte anglais, même pour le Narrateur seulement.
