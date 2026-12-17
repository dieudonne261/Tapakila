# Interface MikroDede : panneaux flottants arrondis, sur Windows 11

Ce document fixe le style de l'interface pour tous les lots. La fenêtre a un fond uni (ou Mica) ; le menu latéral et les cartes flottent dessus, arrondis, avec une bordure fine. La barre de titre (menus) et la barre d'état restent sur le fond, sans bordure. Les contrôles sont ceux de Fluent UI (Microsoft), en noir et blanc pour la marque Dede Services, comme l'exige le cahier des charges.

## Thème

Le gérant choisit **Système**, **Clair** ou **Sombre** (Réglages › Apparence, menu Affichage › Thème, ou la barre d'état). Le choix est enregistré dans la base (`settings.theme`) et appliqué par `nativeTheme.themeSource` : la fenêtre, ses boutons natifs et l'interface changent ensemble. « Système » suit le réglage de Windows.

## Couleurs

Exposées en variables CSS (`--win-*`) par `src/renderer/src/win11.ts`.

| Rôle | Clair | Sombre | Emploi |
| --- | --- | --- | --- |
| Fond de fenêtre | `#EEF0F3` (90 %) | `#121316` (90 %) | Barre de titre, barre d'état, autour des panneaux ; Mica passe légèrement au travers |
| Panneau / carte | `#FFFFFF` | `#18191D` / `#1A1B1F` | Menu latéral, cartes, tableaux |
| Bordure | `#E1E4E8` | `#26282D` | Contour des panneaux et des cartes |
| Séparateur | `#ECEEF1` | `#24262B` | Traits dans les cartes et le menu |
| Survol / sélection | `#0000000A` / `#00000012` | `#FFFFFF0D` / `#FFFFFF17` | Entrées du menu latéral, éléments de la barre d'état |
| Texte secondaire | `#5F6368` | `#9A9CA3` | Descriptions ; contraste AA dans les deux thèmes |
| Accent | `#000000` | `#FFFFFF` | Bouton principal, focus |
| États | succès `#0F7B0F`, alerte `#9D5D00`, erreur `#C42B1C` | `#6CCB5F`, `#FCE100`, `#FF99A4` | En ligne, connexion, hors ligne, erreurs |

Ombre : une seule, très légère (1 px), sous les panneaux et les cartes.

## Coins arrondis

Plus la surface est grande, plus le coin est rond. Les coins sont concentriques : le menu (16 px) a 8 px de marge intérieure, ses entrées ont donc des coins de 8 px.

| Surface | Coin |
| --- | --- |
| Boutons, champs, listes déroulantes, entrées du menu, pastilles d'icône | 8 px (`borderRadiusMedium` de Fluent) |
| Menus déroulants | 10 px |
| Cartes (tableau de bord, réglages, tableaux) | 12 px |
| Menu latéral, dialogues, carte de première installation | 16 px |
| Éléments de la barre d'état | 6 px |

## Typographie

Segoe UI Variable, déjà installée dans Windows. **Tout le texte fait 14 px au moins** (cahier des charges) : corps, descriptions, menus, barre d'état, info-bulles, aides et erreurs sous les champs. Seul le nom de l'application dans la barre de titre de l'écran de connexion est en 12 px, comme dans Windows.

| Niveau | Taille / interligne | Graisse |
| --- | --- | --- |
| Titre de page | 24 / 32, coupe Display | Semibold |
| Nom d'un routeur sur sa carte | 16 / 22 | Semibold |
| Titre de groupe, fil d'Ariane | 14 / 20 | Semibold / Regular |
| Corps, descriptions, tableaux, menus, barre d'état | 14 / 20 | Regular |

## Disposition

```
  [Dd] Fichier Affichage Aller Aide      [ Cyber 1 ▾ ] ● En ligne  il y a 3 s    ◧ ⬓ 🔒  — □ ×   ← barre de titre 40 px
 ╭──────────────────╮
 │ [Dd] Dede Services│   Réglages › Routeurs
 │      Gérant : Dede│   Routeurs                                           [Ajouter un routeur]
 │  ──────────────── │   ╭──────────────────────────────────────────────────────────────────╮
 │ ▢ Tableau de bord │   │ carte, coin 12 px                                                │
 │   Tickets         │   ╰──────────────────────────────────────────────────────────────────╯
 │   …               │
 │  ──────────────── │
 │   Réglages        │
 ╰──────────────────╯
  ● 1 en ligne sur 2                            Gérant : Dede   ☀ Thème : Clair   MikroDede 0.1.0   ← barre d'état 28 px
```

- **Barre de titre (40 px)** : logo, menus **Fichier** (Verrouiller Ctrl+L, Quitter), **Affichage** (menu latéral Ctrl+B, barre d'état, thème), **Aller** (toutes les pages, Réglages Ctrl+,), **Aide** (À propos). Au centre, le routeur choisi et son état. À droite, les boutons de disposition (menu latéral, barre d'état) et le verrouillage. Les boutons natifs se posent sur la barre.
- **Menu latéral** : panneau flottant à 8 px du bord de la fenêtre. Déplié (240 px, icônes et noms) ou replié (58 px, icônes seules avec info-bulle). L'entrée choisie est une pastille pleine. Identité de l'entreprise en haut, Réglages en bas, séparés par des traits courts. L'état replié ou déplié est gardé d'une session à l'autre.
- **Zone de travail** : chaque page commence par un en-tête sur le fond (fil d'Ariane pour les sous-pages, grand titre, actions à droite), puis son contenu **sur toute la largeur**, sans largeur maximale. Les grilles de cartes s'étirent (`auto-fit`) : pas d'espace vide à droite.
- **Barre d'état (28 px, masquable)** : à gauche, l'état des routeurs (clic : tableau de bord) ; à droite, le gérant (clic : Compte), le thème (clic : choix du thème) et la version.

## Composants

- `Page` : en-tête (fil d'Ariane, titre, actions) + contenu pleine largeur.
- `SettingsCard` : icône, titre, description, contrôle à droite ; cliquable avec un chevron quand elle mène à une sous-page. Cartes d'un groupe espacées de 6 px.
- `StatusText` : état d'un routeur, toujours icône colorée + texte (« En ligne », « Connexion… », « Hors ligne »).
- Connexion : écran du type ouverture de session Windows (logo dans un disque, nom, gérant, mot de passe avec la flèche).
- Mouvement : seulement les transitions natives de Fluent (menus, dialogues, notifications).

## Ce qu'on s'interdit

- Largeur maximale sur les pages, marges qui laissent un vide à droite.
- Coins carrés, ou un même coin sur toutes les surfaces quelle que soit leur taille.
- Couleurs vives hors des états, dégradés, ombres lourdes.
- Couleur seule pour porter une information.
- Texte sous 14 px.
- Icônes d'autres familles que Fluent System Icons, emojis.
