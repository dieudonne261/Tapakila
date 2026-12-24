# Impression A4 des tickets : conception

Validée par le gérant le 24 décembre 2026. Dernier module du lot 2 (`docs/cahier-des-charges.md`, module 1).

## But

Imprimer un lot en planches A4, telles que l'aperçu les montre, sans jamais imprimer un ticket que le routeur ne connaît pas ni un ticket déjà utilisé.

## Approches

| Approche | Avis |
| --- | --- |
| **Un PDF, montré en aperçu puis imprimé** (retenue) | Aperçu et papier identiques, enregistrement en PDF gratuit, aucune dépendance |
| Impression directe de la page HTML | Pas de véritable aperçu |
| Bibliothèque PDF | Dépendance de plus, mise en page à refaire à la main |

## Modèles

| Modèle | Grille | Contenu |
| --- | --- | --- |
| Normal | 3 × 6 = 18 | logo, nom, numéro, code, durée, prix, mode d'emploi, contact |
| Petit | 4 × 10 = 40 | logo, nom, numéro, code, durée, prix, réseau et adresse |

Repris des modèles Dede Services du gérant. Marges de 8 mm, traits de coupe communs, lot et numéro de page en bas de feuille. Un texte long rétrécit au lieu de déborder ; seul un nom d'entreprise très long est abrégé.

## Règles

- Seuls les tickets confirmés par le routeur s'impriment. Un lot annulé ou en cours ne s'imprime pas.
- Les tickets utilisés, connectés ou disparus du routeur sont retirés. Routeur injoignable : tout est imprimé, avec un avertissement.
- Le numéro est la position dans le lot : il ne change jamais.
- La date de la dernière impression est gardée ; elle n'est pas écrite si l'impression est annulée, ni pour un PDF enregistré.
- Le PDF reste en mémoire : aucun code n'est écrit dans un fichier temporaire. Il est oublié au verrouillage.

## Réglages › Tickets imprimés

Nom affiché (le nom de l'entreprise), contact ; par routeur : réseau Wi-Fi et adresse de connexion. L'impression est bloquée tant qu'il manque une information du modèle choisi.

## Écran

Bouton « Imprimer » sur chaque lot et Ctrl+P (lot imprimable le plus récent). Le dialogue montre le modèle, l'aperçu et les boutons « Imprimer… » (fenêtre de Windows : imprimante, pages) et « Enregistrer en PDF ».

## Hors périmètre

QR code, imprimantes thermiques, modèles et logo du client.
