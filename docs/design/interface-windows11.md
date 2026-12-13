# Interface MikroDede : langage Windows 11

Ce document fixe le style de l'interface pour tous les lots. Le but : qu'on ne puisse pas distinguer MikroDede d'une application écrite par Microsoft (Paramètres, Microsoft Store, Dev Home), tout en gardant le noir et blanc de la marque Dede Services exigé par le cahier des charges.

## Couleurs

Les couleurs reprennent les ressources de thème de WinUI 3. Elles sont exposées en variables CSS (`--win-*`) par `src/renderer/src/win11.ts` et changent avec le thème de Windows.

| Rôle | Clair | Sombre | Emploi |
| --- | --- | --- | --- |
| Fond de fenêtre | Mica, ou `#F3F3F3` uni | Mica, ou `#202020` uni | Barre de titre et menu, posés directement sur la fenêtre |
| Couche | `#FFFFFF80` | `#3A3A3A4C` | Zone de contenu, à droite du menu |
| Carte | `#FFFFFFB3` | `#FFFFFF0D` | Cartes de réglage, cartes des routeurs, tableaux |
| Contour de carte | `#0000000F` | `#0000001A` | Bord 1 px de chaque carte |
| Texte | `#000000E4` / secondaire `#0000009E` | `#FFFFFF` / secondaire `#FFFFFFC5` | Le texte secondaire ne descend jamais sous le contraste AA |
| Accent | `#000000` | `#FFFFFF` | Marque Dede Services : bouton principal, sélection, focus |
| États | succès `#0F7B0F`, alerte `#9D5D00`, erreur `#C42B1C` | `#6CCB5F`, `#FCE100`, `#FF99A4` | Réservés aux états (en ligne, connexion, hors ligne, erreurs) |

## Typographie

Segoe UI Variable, déjà installée dans Windows : la coupe « Text » pour le corps, la coupe « Display » pour les titres de 20 px et plus.

| Niveau | Taille / interligne | Graisse | Composant Fluent |
| --- | --- | --- | --- |
| Titre de page | 28 / 36 | Semibold | `Title2` |
| Nom d'un routeur sur sa carte | 16 / 22 | Semibold | `Subtitle2` |
| Titre de groupe de cartes | 14 / 20 | Semibold | `Body1Strong` |
| Corps, descriptions, tableaux | 14 / 20 | Regular | `Body1` |
| Titre de la fenêtre seulement | 12 / 16 | Regular | `Caption1` |

Le cahier des charges impose 14 px au moins : les descriptions des cartes, les aides et les messages d'erreur sous les champs restent à 14 px (Windows et Fluent les mettent à 12 px ; voir `global.css`). Seul le titre de la fenêtre, élément du cadre, est en 12 px comme dans toutes les applications Windows.

## Mise en page

```
┌ barre de titre 48 px ───────────────────────────────────────────────────────┐
│ ≡  [Dd] MikroDede        [ Cyber 1 ▾ ]  ● En ligne  il y a 3 s       🔒  — □ × │
├────────────────────┬────────────────────────────────────────────────────────┤
│ [Dd] Dede Services │  Titre de page (28)                                     │
│      Gérant : Dede │  ┌ carte ─────────────────────────────────────────┐   │
│                    │  │ (icône)  Titre                       [contrôle] │   │
│ ▌ Tableau de bord  │  │          Description                            │   │
│   Tickets          │  └─────────────────────────────────────────────────┘   │
│   …                │                                                          │
│ ────────────────── │                                                          │
│   Réglages         │                                                          │
└────────────────────┴────────────────────────────────────────────────────────┘
```

- Barre de titre de 48 px, comme les applications Windows qui y placent des contrôles. Le sélecteur de routeur est centré, à la place de la recherche du Microsoft Store.
- Le menu se pose sur Mica, sans fond. En tête : le logo et le nom de l'entreprise, puis le gérant, comme le compte dans Paramètres. Réglages est en bas du menu, comme dans toutes les applications Windows.
- La zone de contenu est une couche à coin arrondi (8 px en haut à gauche) avec un contour de 1 px, comme le `NavigationView` de WinUI.
- Les pages de formulaires et de réglages sont alignées à gauche et limitées à 1000 px de large. Le tableau de bord et les listes prennent toute la largeur.
- Réglages suit l'application Paramètres de Windows : une page d'accueil faite de cartes cliquables avec un chevron, puis une sous-page dont le titre forme un fil d'Ariane (« Réglages › Routeurs »).

## Composants

- `SettingsCard` : icône 20 px, titre, description, contrôle aligné à droite. Elle devient cliquable avec un chevron quand elle mène à une sous-page. Les cartes d'un même groupe sont espacées de 4 px, les groupes de 24 px.
- `StatusText` : l'état d'un routeur, toujours sous forme d'icône pleine colorée suivie du texte (« En ligne », « Connexion… », « Hors ligne »), comme l'état d'une connexion dans Paramètres. La couleur ne porte jamais l'information seule.
- Connexion : écran du type ouverture de session Windows. Logo dans un disque, nom de l'entreprise, gérant, puis champ mot de passe avec le bouton flèche dans le champ. Comme sous Windows, le champ n'a pas de libellé visible : son nom est donné au Narrateur et rappelé dans le texte d'exemple.
- Interrupteurs : l'état (« Activé », « Désactivé ») est écrit à gauche, comme dans Paramètres.
- Tableaux : posés dans une carte ; les actions de ligne sont des boutons d'icône avec une info-bulle qui sert aussi de nom accessible.
- Mouvement : seulement les transitions natives de Fluent (ouverture des dialogues, notifications). Aucune animation d'entrée de page.

## Ce qu'on s'interdit

- Couleurs vives hors des états, dégradés, ombres portées lourdes.
- Badges colorés comme seule indication d'état.
- Texte sous 14 px dans le contenu.
- Icônes d'autres familles que Fluent System Icons, emojis.
