# Interface MikroDede : poste de travail façon VS Code, sur Windows 11

Ce document fixe le style de l'interface pour tous les lots. MikroDede reprend la disposition de VS Code : barre de titre avec menus, menu latéral repliable, zone de travail pleine largeur, barre d'état, zones séparées par des bordures fines. Les contrôles restent ceux de Fluent UI (Microsoft), en noir et blanc pour la marque Dede Services, comme l'exige le cahier des charges.

## Thème

Le gérant choisit **Système**, **Clair** ou **Sombre** (Réglages › Apparence, menu Affichage › Thème, ou la barre d'état). Le choix est enregistré dans la base (`settings.theme`) et appliqué par `nativeTheme.themeSource` : la fenêtre, ses boutons natifs et l'interface changent ensemble. « Système » suit le réglage de Windows.

## Couleurs

Reprises des thèmes « Dark Modern » et « Light Modern » de VS Code. Elles sont exposées en variables CSS (`--win-*`) par `src/renderer/src/win11.ts`.

| Rôle | Clair | Sombre | Emploi |
| --- | --- | --- | --- |
| Cadre | `#F8F8F8` (85 %) | `#181818` (85 %) | Barre de titre, menu latéral, barre d'état ; Mica passe légèrement au travers |
| Zone de travail | `#FFFFFF` | `#1F1F1F` | Pages, opaques |
| Bordure | `#E5E5E5` | `#2B2B2B` | 1 px entre toutes les zones, contour des cartes |
| Carte | `#F8F8F8` | `#252526` | Cartes de réglage, cartes des routeurs, tableaux |
| Survol / sélection | `#0000000F` / `#0000001A` | `#FFFFFF14` / `#FFFFFF1F` | Entrées du menu latéral, éléments de la barre d'état |
| Texte secondaire | `#616161` | `#9D9D9D` | Descriptions ; contraste AA dans les deux thèmes |
| Accent | `#000000` | `#FFFFFF` | Bouton principal, trait de sélection, focus |
| États | succès `#0F7B0F`, alerte `#9D5D00`, erreur `#C42B1C` | `#6CCB5F`, `#FCE100`, `#FF99A4` | En ligne, connexion, hors ligne, erreurs |

## Typographie

Segoe UI Variable, déjà installée dans Windows. **Tout le texte fait 14 px au moins** (cahier des charges) : corps, descriptions, menus, barre d'état, info-bulles, aides et erreurs sous les champs. Seul le nom de l'application dans la barre de titre de l'écran de connexion est en 12 px, comme dans Windows.

| Niveau | Taille / interligne | Graisse |
| --- | --- | --- |
| Titre de page (barre d'outils) | 20 / 28, coupe Display | Semibold |
| Nom d'un routeur sur sa carte | 16 / 22 | Semibold |
| Titre de groupe | 14 / 20 | Semibold |
| Corps, descriptions, tableaux, menus, barre d'état | 14 / 20 | Regular |

## Disposition

```
┌ barre de titre 40 px ─────────────────────────────────────────────────────────────────┐
│ [Dd] Fichier Affichage Aller Aide     [ Cyber 1 ▾ ] ● En ligne  il y a 3 s   ◧ ⬓ 🔒 — □ × │
├────────────────────┬──────────────────────────────────────────────────────────────────┤
│ [Dd] Dede Services │ Réglages › Routeurs                             [Ajouter un routeur] │  ← barre d'outils de la page
│      Gérant : Dede ├──────────────────────────────────────────────────────────────────┤
│ ▌ Tableau de bord  │ contenu sur toute la largeur                                       │
│   Tickets          │                                                                    │
│   …                │                                                                    │
│ ────────────────── │                                                                    │
│   Réglages         │                                                                    │
├────────────────────┴──────────────────────────────────────────────────────────────────┤
│ ● 1 en ligne sur 2                         Gérant : Dede   ☀ Thème : Clair   MikroDede 0.1.0 │  ← barre d'état 28 px
└───────────────────────────────────────────────────────────────────────────────────────┘
```

- **Barre de titre (40 px)** : logo, menus **Fichier** (Verrouiller Ctrl+L, Quitter), **Affichage** (menu latéral Ctrl+B, barre d'état, thème), **Aller** (toutes les pages, Réglages Ctrl+,), **Aide** (À propos). Au centre, le routeur choisi et son état. À droite, les boutons de disposition (menu latéral, barre d'état) et le verrouillage. Les boutons natifs se posent sur la barre, qui couvre toute la largeur.
- **Menu latéral** : déplié (240 px, icônes et noms) ou replié (48 px, icônes seules avec info-bulle, comme la barre d'activité de VS Code). Trait de sélection de 3 px à gauche. Identité de l'entreprise en haut, Réglages en bas. L'état replié ou déplié est gardé d'une session à l'autre.
- **Zone de travail** : chaque page commence par une barre d'outils (titre ou fil d'Ariane à gauche, actions à droite), puis son contenu **sur toute la largeur**, sans largeur maximale. Les grilles de cartes s'étirent (`auto-fit`) : pas d'espace vide à droite.
- **Barre d'état (28 px, masquable)** : à gauche, l'état des routeurs (clic : tableau de bord) ; à droite, le gérant (clic : Compte), le thème (clic : choix du thème) et la version.

## Composants

- `Page` : barre d'outils de page + contenu pleine largeur.
- `SettingsCard` : icône, titre, description, contrôle à droite ; cliquable avec un chevron quand elle mène à une sous-page.
- `StatusText` : état d'un routeur, toujours icône colorée + texte (« En ligne », « Connexion… », « Hors ligne »).
- Connexion : écran du type ouverture de session Windows (logo dans un disque, nom, gérant, mot de passe avec la flèche).
- Mouvement : seulement les transitions natives de Fluent (menus, dialogues, notifications).

## Ce qu'on s'interdit

- Largeur maximale sur les pages, marges qui laissent un vide à droite.
- Couleurs vives hors des états, dégradés, ombres lourdes.
- Couleur seule pour porter une information.
- Texte sous 14 px.
- Icônes d'autres familles que Fluent System Icons, emojis.
