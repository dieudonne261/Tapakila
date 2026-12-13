# Lot 1 : fondations et routeurs — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objectif :** une application Electron qui s'installe en mode développement, s'ouvre dans une fenêtre Fluent (Mica, thème Windows), protège l'accès par le compte gérant, garde ses données dans SQLite et gère la liste des routeurs MikroTik avec leur connexion en direct.

**Architecture :** toute la logique tourne dans le processus principal (services `src/main/*`, chacun testé seul avec Vitest sous Node). L'interface React + Fluent UI v9 (`src/renderer`) n'appelle qu'une liste fermée de canaux IPC exposés par le preload ; chaque appel est validé par un schéma zod côté principal. Le client de l'API RouterOS est écrit pour le projet (protocole binaire du port 8728/8729), avec une connexion et une file de requêtes par routeur.

**Pile technique (versions exactes, vérifiées le 13/12/2026, toutes MIT sauf TypeScript en Apache 2.0) :**
- Exécution : `electron@45.7.0` (Node 24.23 intégré), `better-sqlite3@13.2.0` (binaires N-API inclus : aucun compilateur requis, même binaire sous Node 26 et Electron 45 — vérifié), `zod@4.6.7`.
- Interface : `react@19.3.1`, `react-dom@19.3.1`, `@fluentui/react-components@9.75.3` (inclut Nav, DataGrid, Toast, MessageBar), `@fluentui/react-icons@2.0.348`.
- Outils : `electron-vite@6.0.0`, `vite@8.4.2`, `@vitejs/plugin-react@6.3.1`, `typescript@7.0.2`, `vitest@5.1.2`, `tsx@4.23.16`, `@types/node@24.19.5`, `@types/react@19.3.3`, `@types/react-dom@19.3.0`, `@types/better-sqlite3@9.6.0`.

**Spec :** `docs/cahier-des-charges.md` (sections « Fonctions par module › 0. Routeurs et connexion », « Interface Fluent », « Architecture technique », « Performance et fiabilité », « Sécurité », lot 1 du « Planning par lots »).

## Contraintes globales

Valeurs reprises du cahier des charges ; elles s'appliquent à chaque tâche.

- Poste : Windows 10/11, moins de 4 Go de RAM ; Electron 64 bits ; mémoire 300 Mo maximum en usage normal ; démarrage jusqu'au tableau de bord 4 s maximum ; changement d'écran 300 ms maximum.
- Routeurs : RouterOS v6, « API classique sur le port 8728 (8729 en SSL) ; pas d'API REST ».
- Hors ligne : « aucune police, icône ou script chargé depuis Internet ».
- Langue : français ; « Textes dans des fichiers de traduction dès le départ ».
- Thème : « clair ou sombre selon le réglage de Windows, bascule automatique » ; « Couleur d'accent neutre (noir en clair, blanc en sombre) ; rouge, vert et orange réservés aux états ».
- Police « Segoe UI Variable » ; icônes « Fluent System Icons, intégrées au logiciel ».
- Accessibilité : « contraste AA minimum, texte de 14 px au moins », « focus clavier toujours visible ».
- Taille d'écran : « utilisable dès 1280 × 720 ».
- Electron durci : « `contextIsolation` activé, `nodeIntegration` et `webviewTag` désactivés, sandbox active, politique de sécurité du contenu (CSP) stricte, aucune page distante chargée ».
- IPC : « liste fermée de fonctions » ; « chaque appel est vérifié côté Node (types, valeurs autorisées) ».
- Secrets : mots de passe des routeurs chiffrés par `safeStorage`, « jamais affichés ni exportés » ; compte gérant « mot de passe haché », « verrouillage automatique après 10 minutes d'inactivité ».
- Routeurs : « Une connexion ouverte et réutilisée par routeur, une file de requêtes par routeur, délai d'attente de 5 s » ; « Reconnexion automatique avec délai croissant (5 s, 15 s, 60 s) » ; « Un routeur hors ligne n'empêche jamais de travailler sur les autres ».
- Base : « SQLite en mode WAL et écritures en transaction » ; « Sauvegarde automatique quotidienne de la base (7 dernières gardées) ».
- Journal des actions sensibles : ce lot couvre « modification d'un routeur ».
- Code : « TypeScript partout » ; « un service par domaine […] chacun testé seul […] sans dépendre de l'interface » ; aucun code repris de Mikhmon (GPL v2).
- **Écart assumé 1 :** mot de passe gérant haché avec `crypto.scrypt` (N=32768, r=8, p=3, sel de 16 octets, clé de 32 octets) au lieu de bcrypt/argon2 : intégré à Node et Electron, sans module natif à compiler, résistant en mémoire comme argon2.
- **Écart assumé 2 :** client RouterOS écrit pour le projet au lieu de `node-routeros` (cité « ex. » dans la spec) : maîtrise de la file, du délai de 5 s et des reconnexions, testable avec un faux routeur.
- Hors de ce lot : import depuis Mikhmon (lots 2 et 6), consultation du journal d'erreurs dans Réglages, sauvegarde manuelle sur clé USB, clé de licence, modules 1 à 8.

Conventions : commandes PowerShell lancées depuis `C:\laragon\www\MikroDede` ; identifiants de code en anglais, textes affichés en français via `t()` ; imports relatifs sans alias ; messages de commit en français terminés par la ligne `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Points d'attention pour la relecture

Cas que la spec implique sans les nommer, et qui gêneraient le plus le gérant ; chacun a son test dans la tâche indiquée.

1. Mot de passe de routeur avec caractères spéciaux (`p@ss=wörd`), y compris sur un RouterOS v6 antérieur à 6.43 (connexion par défi MD5) : la connexion doit réussir — tâche 7.
2. Un routeur éteint au démarrage du PC : l'application démarre, les autres routeurs passent en ligne, le routeur éteint réessaie seul — tâche 9.
3. Le rafraîchissement automatique (états des routeurs, contrôles de santé) ne doit pas empêcher le verrouillage après 10 minutes sans action du gérant — tâches 4 et 5.
4. Aucun mot de passe ne sort du processus principal : ni dans les vues envoyées à l'interface, ni dans le journal d'erreurs, ni dans le journal d'audit — tâches 4 et 9.
5. Coupure de courant pendant une migration de la base : la base reste dans son état précédent et l'application redémarre — tâche 3.

---

### Tâche 1 : projet Electron + TypeScript, socle partagé (types de résultat, traductions)

**Fichiers :**
- Créer : `package.json`, `electron.vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json`, `vitest.config.ts`, `.gitignore`
- Créer : `src/main/index.ts` (fenêtre minimale provisoire), `src/preload/index.ts` (vide), `src/renderer/index.html`, `src/renderer/src/main.tsx`
- Créer : `src/shared/result.ts`, `src/shared/i18n/fr.ts`, `src/shared/i18n/index.ts`
- Test : `src/shared/i18n/i18n.test.ts`

**Interfaces :**
- Produit : `ERROR_CODES` (tableau `as const`) et `type ErrorCode = typeof ERROR_CODES[number]` avec exactement : `INVALID_INPUT`, `LOCKED`, `NO_ACCOUNT`, `ACCOUNT_EXISTS`, `BAD_PASSWORD`, `TOO_MANY_ATTEMPTS`, `NOT_FOUND`, `DUPLICATE_NAME`, `ROUTER_UNREACHABLE`, `ROUTER_TIMEOUT`, `ROUTER_AUTH_FAILED`, `ROUTER_TLS_FAILED`, `ROUTER_TRAP`, `ROUTER_OFFLINE`, `INTERNAL`.
- Produit : `type Result<T> = { ok: true; value: T } | { ok: false; code: ErrorCode; detail?: string }`.
- Produit : `t(key: MessageKey, params?: Record<string, string | number>): string` (remplace `{nom}` par `params.nom` ; clé inconnue → renvoie la clé) et `errorMessage(code: ErrorCode, detail?: string, params?: Record<string, string | number>): string` (`detail` remplit `{detail}`). `MessageKey` = chemins pointés de l'objet `fr` (typés).

- [ ] **Étape 1 : créer le dépôt et le `package.json`**

`git init -b main`. `package.json` : `"name": "mikrodede"`, `"productName": "MikroDede"`, `"version": "0.1.0"`, `"private": true`, `"main": "out/main/index.js"`, sans champ `"type"` (sorties CommonJS). Scripts : `dev` = `electron-vite dev`, `build` = `electron-vite build`, `start` = `electron-vite preview`, `typecheck` = `tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.web.json`, `test` = `vitest run`, `fake-router` = `tsx scripts/fake-router.ts` (script créé en tâche 10). `dependencies` : `better-sqlite3`, `zod` (seuls modules chargés par le processus principal). Tout le reste en `devDependencies` (React et Fluent sont empaquetés par Vite dans l'interface). Versions exactes de l'en-tête.

- [ ] **Étape 2 : installer et autoriser le script d'installation d'Electron**

Run : `npm install` puis `npm approve-scripts electron`, puis `Test-Path node_modules\electron\path.txt`.
Attendu : `True`. Si `False` : `node node_modules\electron\install.js` (télécharge le binaire), puis revérifier.

- [ ] **Étape 3 : configurer TypeScript, electron-vite et Vitest**

`tsconfig.node.json` (main, preload, shared, scripts, tests) : `strict`, `target ES2023`, `module ESNext`, `moduleResolution Bundler`, `types ["node"]`, `noEmit`. `tsconfig.web.json` (renderer + shared) : idem avec `jsx react-jsx`, `lib ["ES2023","DOM","DOM.Iterable"]`, sans `types node`. `tsconfig.json` ne fait que référencer les deux. `electron.vite.config.ts` : main et preload en sortie CommonJS (le preload doit l'être, car la sandbox est active) ; renderer avec `@vitejs/plugin-react`. `vitest.config.ts` : `environment: 'node'`, `include: ['src/**/*.test.ts']`. `.gitignore` : `node_modules/`, `out/`, `dist/`, `*.db`, `*.db-wal`, `*.db-shm`, `*.log`.

- [ ] **Étape 4 : écrire le test des traductions**

```ts
import { expect, test } from 'vitest'
import { ERROR_CODES } from '../result'
import { errorMessage, t } from './index'

test('t renvoie le texte français', () => {
  expect(t('nav.dashboard')).toBe('Tableau de bord')
})
test('t remplace les paramètres', () => {
  expect(t('errors.TOO_MANY_ATTEMPTS', { seconds: 42 })).toBe("Trop d'essais. Réessayez dans 42 s.")
})
test('chaque code d\'erreur a un message', () => {
  for (const code of ERROR_CODES) expect(errorMessage(code)).not.toBe(`errors.${code}`)
})
test('ROUTER_TRAP reprend le message du routeur', () => {
  expect(errorMessage('ROUTER_TRAP', 'no such item')).toBe('Le routeur a refusé la commande : no such item')
})
```

- [ ] **Étape 5 : vérifier que le test échoue**

Run : `npm test -- src/shared/i18n`
Attendu : FAIL (module `./index` introuvable).

- [ ] **Étape 6 : écrire `result.ts`, `fr.ts` et `index.ts`**

`fr.ts` exporte `export const fr = { … } as const`. Textes fixés par ce plan :
- `nav` : `dashboard` « Tableau de bord », `tickets` « Tickets », `profiles` « Profils », `active` « Connectés », `sales` « Ventes », `cash` « Caisse », `traffic` « Trafic », `network` « Réseau », `pppoe` « PPPoE », `settings` « Réglages ».
- `errors` : `INVALID_INPUT` « Certaines valeurs sont invalides. » ; `LOCKED` « Session verrouillée. Reconnectez-vous. » ; `NO_ACCOUNT` « Aucun compte gérant n'existe encore. » ; `ACCOUNT_EXISTS` « Le compte gérant existe déjà. » ; `BAD_PASSWORD` « Mot de passe incorrect. » ; `TOO_MANY_ATTEMPTS` « Trop d'essais. Réessayez dans {seconds} s. » ; `NOT_FOUND` « Élément introuvable. » ; `DUPLICATE_NAME` « Un routeur porte déjà ce nom. » ; `ROUTER_UNREACHABLE` « Routeur injoignable : vérifiez l'adresse IP, le port et que le service API est activé. » ; `ROUTER_TIMEOUT` « Le routeur ne répond pas (délai de 5 s dépassé). » ; `ROUTER_AUTH_FAILED` « Utilisateur ou mot de passe du routeur refusé. » ; `ROUTER_TLS_FAILED` « Connexion SSL impossible : vérifiez qu'un certificat est installé pour api-ssl sur le routeur. » ; `ROUTER_TRAP` « Le routeur a refusé la commande : {detail} » ; `ROUTER_OFFLINE` « Routeur hors ligne. » ; `INTERNAL` « Erreur interne. Consultez le journal. »
Les tâches suivantes ajoutent leurs textes dans ce même fichier.

- [ ] **Étape 7 : fenêtre minimale et vérifications**

`src/main/index.ts` provisoire : ouvre une `BrowserWindow` 1280 × 760 qui charge le renderer (URL de dev `process.env.ELECTRON_RENDERER_URL`, sinon `out/renderer/index.html`). `main.tsx` affiche `t('nav.dashboard')` dans un `FluentProvider` avec `webLightTheme`.
Run : `npm test` → PASS (4 tests) ; `npm run typecheck` → aucune erreur ; `npm run dev` → une fenêtre affiche « Tableau de bord ». Fermer la fenêtre.

- [ ] **Étape 8 : commit**

`git add -A` puis `git commit -m "Lot 1 : projet Electron + TypeScript, résultats et traductions"`.

---

### Tâche 2 : fenêtre Fluent (Mica, thème Windows, barre de titre intégrée, durcissement, coquille de navigation)

**Fichiers :**
- Créer : `src/shared/window-colors.ts`, `src/main/platform.ts`, `src/main/trusted.ts`, `src/main/window.ts`, `src/main/security.ts`
- Créer : `src/renderer/src/theme.ts`, `src/renderer/src/hooks/useSystemDark.ts`, `src/renderer/src/shell/AppShell.tsx`, `src/renderer/src/shell/NavMenu.tsx`, `src/renderer/src/pages/DashboardPage.tsx`, `src/renderer/src/pages/PlaceholderPage.tsx`, `src/renderer/src/App.tsx`
- Modifier : `src/main/index.ts`, `src/renderer/index.html`, `electron.vite.config.ts`, `src/shared/i18n/fr.ts`
- Test : `src/main/platform.test.ts`, `src/main/trusted.test.ts`, `src/shared/window-colors.test.ts`

**Interfaces :**
- Produit : `supportsMica(platform: string, release: string): boolean` — vrai si `win32` et numéro de build (3e champ de `os.release()`) ≥ 22621 (Windows 11 22H2, minimum de `backgroundMaterial`).
- Produit : `isTrustedSender(url: string, trusted: { devOrigin: string | null; rendererFileUrl: string }): boolean`.
- Produit : `windowColors(dark: boolean, micaActive: boolean): { overlay: string; symbol: string; background: string }`, partagé par le principal (barre de titre) et l'interface (fond de la coquille).
- Produit : `createMainWindow(opts: { micaActive: boolean; dark: boolean; preloadPath: string; devUrl: string | null; indexHtml: string }): BrowserWindow`, `applyWindowLook(win: BrowserWindow, dark: boolean, micaActive: boolean): void`, `hardenApp(trusted: { devOrigin: string | null; rendererFileUrl: string }): void`.
- Produit (renderer) : `type PageId = 'dashboard' | 'tickets' | 'profiles' | 'active' | 'sales' | 'cash' | 'traffic' | 'network' | 'pppoe' | 'settings'` dans `shell/NavMenu.tsx`.

- [ ] **Étape 1 : écrire les tests**

```ts
// platform.test.ts
test.each([
  ['win32', '10.0.19045', false], ['win32', '10.0.22000', false],
  ['win32', '10.0.22621', true], ['win32', '10.0.26100', true], ['linux', '6.1.0', false],
])('supportsMica(%s, %s) = %s', (p, r, expected) => expect(supportsMica(p, r)).toBe(expected))

// trusted.test.ts
const file = 'file:///C:/MikroDede/out/renderer/index.html'
test('accepte la page de l\'application, même avec un fragment', () => {
  expect(isTrustedSender(file, { devOrigin: null, rendererFileUrl: file })).toBe(true)
  expect(isTrustedSender(file + '#/x', { devOrigin: null, rendererFileUrl: file })).toBe(true)
})
test('accepte le serveur de dev seulement en dev', () => {
  expect(isTrustedSender('http://localhost:5173/', { devOrigin: 'http://localhost:5173', rendererFileUrl: file })).toBe(true)
  expect(isTrustedSender('http://localhost:5174/', { devOrigin: 'http://localhost:5173', rendererFileUrl: file })).toBe(false)
  expect(isTrustedSender('http://localhost:5173/', { devOrigin: null, rendererFileUrl: file })).toBe(false)
})
test('refuse tout le reste', () => {
  for (const u of ['https://evil.example/', 'file:///C:/autre.html', '', 'pas une url'])
    expect(isTrustedSender(u, { devOrigin: null, rendererFileUrl: file })).toBe(false)
})

// window-colors.test.ts
test.each([
  [false, true, { overlay: '#00000000', symbol: '#000000', background: '#00000000' }],
  [true, true, { overlay: '#00000000', symbol: '#ffffff', background: '#00000000' }],
  [false, false, { overlay: '#f3f3f3', symbol: '#000000', background: '#f3f3f3' }],
  [true, false, { overlay: '#202020', symbol: '#ffffff', background: '#202020' }],
])('windowColors(dark=%s, mica=%s)', (dark, mica, expected) => expect(windowColors(dark, mica)).toEqual(expected))
```

- [ ] **Étape 2 : vérifier l'échec**

Run : `npm test -- src/main/platform src/main/trusted src/shared/window-colors` → FAIL (modules absents).

- [ ] **Étape 3 : implémenter `platform.ts`, `trusted.ts`, `window-colors.ts`**

Aucun import d'`electron` dans ces trois fichiers (ils doivent tourner sous Vitest).

- [ ] **Étape 4 : vérifier le succès**

Même commande → PASS.

- [ ] **Étape 5 : fenêtre et durcissement (`window.ts`, `security.ts`, `index.ts`)**

`createMainWindow` : 1280 × 760, `minWidth 1024`, `minHeight 640`, `show: false` puis `show()` sur `ready-to-show`, `titleBarStyle: 'hidden'`, `titleBarOverlay: { color: overlay, symbolColor: symbol, height: 40 }`, `backgroundMaterial: micaActive ? 'mica' : 'none'`, `backgroundColor: background` ; `webPreferences` : `preload`, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webviewTag: false`, `spellcheck: false`, `devTools: !app.isPackaged`. `applyWindowLook` appelle `setTitleBarOverlay`, `setBackgroundMaterial` et `setBackgroundColor` avec `windowColors`. `hardenApp` : sur `web-contents-created`, `setWindowOpenHandler(() => ({ action: 'deny' }))`, `will-navigate` annulé si `!isTrustedSender(url, trusted)`, `will-attach-webview` annulé ; `session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false))`. Dans `index.ts` : `app.setAppUserModelId('mg.dedeservices.mikrodede')`, verrou d'instance unique (`requestSingleInstanceLock`, sinon `app.quit()` ; `second-instance` → restaurer et focaliser la fenêtre), `nativeTheme.on('updated')` → `applyWindowLook`. Dans ce lot, Mica est actif dès que `supportsMica` est vrai ; le réglage arrive en tâche 4.

- [ ] **Étape 6 : CSP**

Plugin Vite local dans `electron.vite.config.ts` (`transformIndexHtml`) qui insère la balise meta CSP. En production : `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`. En `serve` (dev) seulement : ajouter `'unsafe-inline'` à `script-src` (préambule React Refresh) et `ws://localhost:*` à `connect-src`. (`style-src 'unsafe-inline'` est requis par Griffel, le moteur CSS de Fluent.)

- [ ] **Étape 7 : thème et coquille**

`theme.ts` : `FONT = '"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", sans-serif'` ; dégradé de gris `BrandVariants` 10→160 : `#020202 #111111 #1c1c1c #262626 #303030 #3b3b3b #464646 #515151 #5d5d5d #696969 #767676 #838383 #909090 #9e9e9e #acacac #bababa` ; `lightTheme = { ...createLightTheme(grey), fontFamilyBase: FONT, ...accentLight }` et `darkTheme` de même avec `createDarkTheme`. Accent clair : `colorBrandBackground #000000`, `…Hover #2b2b2b`, `…Pressed #3d3d3d`, `…Selected #1f1f1f`, `colorNeutralForegroundOnBrand #ffffff`, `colorBrandForeground1 #000000`, `colorBrandForeground2 #1f1f1f`, `colorBrandForegroundLink #000000`, `colorCompoundBrandBackground #000000`, `colorCompoundBrandStroke #000000`, `colorBrandStroke1 #000000`. Accent sombre : les mêmes jetons en `#ffffff`, survol `#e6e6e6`, pression `#cccccc`, sélection `#f0f0f0`, `colorNeutralForegroundOnBrand #000000`. `useSystemDark()` suit `matchMedia('(prefers-color-scheme: dark)')`. `html`, `body` et `#root` en hauteur 100 %, marges nulles, fond `transparent`.
`AppShell` : grille avec une barre du haut de 40 px (`-webkit-app-region: drag`, éléments interactifs en `no-drag`, largeur limitée à `env(titlebar-area-width)` pour ne pas passer sous les boutons natifs), menu latéral à gauche, contenu à droite sur un fond `tokens.colorNeutralBackground1` avec un arrondi de 8 px en haut à gauche (aspect Windows 11 au-dessus de Mica). Fond de la coquille : `windowColors(dark, micaActive).background`. `NavMenu` : `NavDrawer` Fluent `type="inline"`, repliable par un bouton hamburger, 10 entrées dans l'ordre de la spec avec icônes Fluent (`Home`, `TicketDiagonal`, `Tag`, `PeopleCommunity`, `ChartMultiple`, `Money`, `DataTrending`, `Router`, `PlugConnected`, `Settings`, variantes `20Regular`). `PlaceholderPage` affiche `t('placeholder.comingInLot', { lot })` = « Ce module arrive au lot {lot}. » ; lots : tickets et profils → 2, connectés et trafic → 3, ventes et caisse → 4, réseau et PPPoE → 5. `DashboardPage` affiche pour l'instant son titre. La navigation est un simple état `PageId` dans `App.tsx`, sans bibliothèque de routage.

- [ ] **Étape 8 : vérifier à l'écran**

Run : `npm run dev`. Vérifier : Mica visible derrière le menu (Windows 11), boutons natifs réduire/agrandir/fermer en haut à droite, glisser la barre du haut déplace la fenêtre, menu repliable. Passer Windows en mode sombre (Paramètres › Personnalisation › Couleurs) : l'interface et les symboles de la barre de titre basculent sans redémarrer. Console DevTools : aucune violation CSP. Fenêtre redimensionnée en 1280 × 720 : rien n'est coupé.

- [ ] **Étape 9 : commit**

`git commit -m "Lot 1 : fenêtre Fluent, Mica, thème Windows, durcissement Electron"` (après `git add -A`).

---

### Tâche 3 : base SQLite (migrations, sauvegarde quotidienne), journal d'erreurs, réglages, audit

**Fichiers :**
- Créer : `migrations/001_init.sql`, `src/main/env.d.ts` (`declare module '*.sql?raw'`), `src/main/db/database.ts`, `src/main/db/migrations.ts`, `src/main/db/backup.ts`, `src/main/logger.ts`, `src/main/errors.ts`, `src/main/settings/settings-service.ts`, `src/main/audit/audit-service.ts`, `src/main/testing/db.ts` (aides de test : `tempDir()`, `migratedDb()`)
- Modifier : `src/main/index.ts`, `src/shared/api.ts` (créé ici : `UiSettings`)
- Test : `src/main/db/database.test.ts`, `src/main/db/backup.test.ts`, `src/main/logger.test.ts`, `src/main/settings/settings-service.test.ts`, `src/main/audit/audit-service.test.ts`

**Interfaces :**
- Produit : `type DB = Database.Database` ; `openDatabase(file: string): DB` (pragmas `journal_mode = WAL`, `synchronous = FULL`, `foreign_keys = ON`, `busy_timeout = 5000`) ; `interface Migration { version: number; sql: string }` ; `migrate(db: DB, migrations: Migration[]): number` (version atteinte, suivie par `PRAGMA user_version` ; chaque migration et sa mise à jour de version dans une seule transaction) ; `MIGRATIONS: Migration[]` (importe `../../../migrations/001_init.sql?raw`).
- Produit : `runDailyBackup(db: DB, dir: string, now: Date, keep = 7): Promise<string | null>` — fichier `mikrodede-AAAA-MM-JJ.db` (date locale), `null` si celui du jour existe déjà ; supprime les plus anciens au-delà de `keep` parmi les fichiers de ce motif uniquement.
- Produit : `interface Logger { info(msg: string, meta?: Record<string, unknown>): void; warn(msg: string, meta?: Record<string, unknown>): void; error(msg: string, err?: unknown): void }` ; `createFileLogger(dir: string, opts?: { maxBytes?: number; files?: number }): Logger` (défauts 1 000 000 octets, 3 fichiers : `mikrodede.log`, `.1`, `.2`) ; `nullLogger: Logger`.
- Produit : `class AppError extends Error { constructor(readonly code: ErrorCode, readonly detail?: string) }`.
- Produit : `interface UiSettings { mica: boolean; businessName: string }` ; `class SettingsService { constructor(db: DB); get(): UiSettings; set(patch: Partial<UiSettings>): UiSettings }` (défauts `{ mica: true, businessName: 'Dede Services' }`, valeur JSON par clé dans `settings`).
- Produit : `type AuditAction = 'router.create' | 'router.update' | 'router.delete' | 'auth.setup' | 'auth.password-changed' | 'auth.lockout'` ; `class AuditService { constructor(db: DB); record(action: AuditAction, detail: string): void; recent(limit: number): { at: string; action: AuditAction; detail: string }[] }`.

Schéma `001_init.sql` (dates en texte ISO UTC `strftime('%Y-%m-%dT%H:%M:%fZ','now')`) :
- `users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'gerant' CHECK (role IN ('gerant','caissier')), created_at TEXT NOT NULL DEFAULT (…))`
- `routers(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, host TEXT NOT NULL, port INTEGER NOT NULL CHECK (port BETWEEN 1 AND 65535), use_tls INTEGER NOT NULL DEFAULT 0 CHECK (use_tls IN (0,1)), username TEXT NOT NULL, password_enc BLOB NOT NULL, hotspot_name TEXT NOT NULL DEFAULT '', currency TEXT NOT NULL DEFAULT 'Ar', created_at TEXT NOT NULL DEFAULT (…), updated_at TEXT NOT NULL DEFAULT (…))`
- `settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)`
- `audit_log(id INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT (…), action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '')` + `CREATE INDEX audit_log_at ON audit_log(at)`

- [ ] **Étape 1 : écrire les tests**

```ts
// database.test.ts — fichiers temporaires (WAL ne s'applique pas à :memory:)
test('migrate crée les tables et passe en version 1', () => {
  const db = openDatabase(join(tempDir(), 't.db'))
  expect(migrate(db, MIGRATIONS)).toBe(1)
  const names = db.prepare("select name from sqlite_master where type='table'").pluck().all()
  expect(names).toEqual(expect.arrayContaining(['users', 'routers', 'settings', 'audit_log']))
  expect(db.pragma('journal_mode', { simple: true })).toBe('wal')
  expect(db.pragma('foreign_keys', { simple: true })).toBe(1)
})
test('migrate est idempotent', () => { /* deux appels → 1, aucune erreur */ })
test('une migration en échec est annulée entièrement', () => {
  const db = openDatabase(join(tempDir(), 't.db'))
  expect(() => migrate(db, [{ version: 1, sql: 'CREATE TABLE a(x); CREATE TABL oops;' }])).toThrow()
  expect(db.pragma('user_version', { simple: true })).toBe(0)
  expect(db.prepare("select count(*) from sqlite_master where name='a'").pluck().get()).toBe(0)
})
test('refuse une base plus récente que le logiciel', () => {
  const db = openDatabase(join(tempDir(), 't.db')); db.pragma('user_version = 5')
  expect(() => migrate(db, MIGRATIONS)).toThrow(/plus récente/)
})
test('les noms de routeurs sont uniques sans tenir compte de la casse', () => {
  const db = migratedDb()
  const ins = db.prepare("insert into routers(name, host, port, username, password_enc) values (?, '1.1.1.1', 8728, 'admin', x'00')")
  ins.run('Cyber')
  expect(() => ins.run('cyber')).toThrow(/UNIQUE/)
})

// backup.test.ts
test('une sauvegarde par jour', async () => {
  const db = migratedDb(); const dir = tempDir()
  const p = await runDailyBackup(db, dir, new Date(2026, 11, 13, 9))
  expect(basename(p!)).toBe('mikrodede-2026-12-13.db')
  expect(await runDailyBackup(db, dir, new Date(2026, 11, 13, 18))).toBeNull()
})
test('garde les 7 plus récentes et ne touche pas aux autres fichiers', async () => {
  // dir contient mikrodede-2026-12-01.db … mikrodede-2026-12-09.db et notes.txt
  await runDailyBackup(migratedDb(), dir, new Date(2026, 11, 13, 9))
  expect(readdirSync(dir).sort()).toEqual([
    'mikrodede-2026-12-04.db', 'mikrodede-2026-12-05.db', 'mikrodede-2026-12-06.db', 'mikrodede-2026-12-07.db',
    'mikrodede-2026-12-08.db', 'mikrodede-2026-12-09.db', 'mikrodede-2026-12-13.db', 'notes.txt'])
})

// logger.test.ts
test('écrit une ligne datée avec le niveau', () => {
  const dir = tempDir(); createFileLogger(dir).error('échec', new Error('boom'))
  expect(readFileSync(join(dir, 'mikrodede.log'), 'utf8')).toMatch(/^\d{4}-\d\d-\d\dT.+Z ERROR échec .*boom/m)
})
test('fait tourner les fichiers au-delà de maxBytes, 3 au plus', () => {
  const dir = tempDir(); const log = createFileLogger(dir, { maxBytes: 200, files: 3 })
  for (let i = 0; i < 20; i++) log.info('ligne de test numéro ' + i)
  expect(readdirSync(dir).sort()).toEqual(['mikrodede.log', 'mikrodede.log.1', 'mikrodede.log.2'])
})

// settings-service.test.ts
test('valeurs par défaut', () => expect(new SettingsService(migratedDb()).get()).toEqual({ mica: true, businessName: 'Dede Services' }))
test('un changement est conservé', () => {
  const db = migratedDb(); new SettingsService(db).set({ mica: false })
  expect(new SettingsService(db).get()).toEqual({ mica: false, businessName: 'Dede Services' })
})

// audit-service.test.ts
test('enregistre et relit une action', () => {
  const audit = new AuditService(migratedDb()); audit.record('router.update', 'Cyber 1')
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.update', detail: 'Cyber 1', at: expect.stringMatching(/Z$/) })
})
```

- [ ] **Étape 2 : vérifier l'échec** — Run : `npm test -- src/main/db src/main/logger src/main/settings src/main/audit` → FAIL.

- [ ] **Étape 3 : implémenter les modules des Interfaces ci-dessus.** `runDailyBackup` utilise `db.backup(chemin)` de better-sqlite3. Le message d'erreur de version trop récente contient « plus récente ».

- [ ] **Étape 4 : vérifier le succès** — même commande → PASS.

- [ ] **Étape 5 : brancher au démarrage (`index.ts`)**

Dossiers dans `app.getPath('userData')` : `data/mikrodede.db`, `backups/`, `logs/`. Au démarrage : logger, `process.on('uncaughtException' | 'unhandledRejection')` → `logger.error`, `openDatabase` + `migrate` (en cas d'échec : `dialog.showErrorBox` en français puis `app.quit()`), `runDailyBackup` immédiat puis toutes les 6 h. À la fermeture (`will-quit`) : `db.close()`.
Run : `npm run dev`, fermer, puis `Get-ChildItem "$env:APPDATA\MikroDede" -Recurse | Select-Object FullName` → `data\mikrodede.db`, `backups\mikrodede-<date du jour>.db`, `logs\mikrodede.log` présents.

- [ ] **Étape 6 : commit** — `git commit -m "Lot 1 : base SQLite, migrations, sauvegarde quotidienne, journal"`.

---

### Tâche 4 : registre IPC vérifié, preload, réglages Apparence

**Fichiers :**
- Créer : `src/shared/channels.ts`, `src/shared/schemas.ts`, `src/main/ipc/registry.ts`, `src/main/ipc/handlers.ts`, `src/renderer/src/api.ts`, `src/renderer/src/pages/settings/SettingsPage.tsx`, `src/renderer/src/pages/settings/AppearanceTab.tsx`
- Modifier : `src/shared/api.ts`, `src/preload/index.ts`, `src/main/index.ts`, `src/renderer/src/App.tsx`, `src/shared/i18n/fr.ts`
- Test : `src/main/ipc/registry.test.ts`, `src/shared/schemas.test.ts`

**Interfaces :**
- Produit : `channels.ts` — `INVOKE = { appInfo: 'app:info', authState: 'auth:state', authSetup: 'auth:setup', authLogin: 'auth:login', authLock: 'auth:lock', authChangePassword: 'auth:change-password', settingsGet: 'settings:get', settingsSet: 'settings:set', routersList: 'routers:list', routersCreate: 'routers:create', routersUpdate: 'routers:update', routersRemove: 'routers:remove', routersTest: 'routers:test', routersStatuses: 'routers:statuses', routersReconnect: 'routers:reconnect' } as const` ; `SEND = { authActivity: 'auth:activity' } as const` ; `EVENTS = { routerStatus: 'routers:status', authLocked: 'auth:locked' } as const`. Toute la liste est déclarée ici ; les tâches 5 et 9 branchent les gestionnaires.
- Produit : `api.ts` — `interface AppInfo { version: string; micaSupported: boolean }` et l'interface complète `MikroApi` (chaque méthode invoke renvoie `Promise<Result<T>>`, une seule entrée objet par appel) :
  `app.info()`, `auth.state()`, `auth.setup(SetupInput)`, `auth.login(LoginInput)`, `auth.lock()`, `auth.changePassword(ChangePasswordInput)`, `auth.activity(): void`, `settings.get()`, `settings.set(Partial<UiSettings>)`, `routers.list()`, `routers.create(RouterInput)`, `routers.update(RouterUpdateInput)`, `routers.remove({ id })`, `routers.test(RouterTestInput)`, `routers.statuses()`, `routers.reconnect({ id })`, `on.routerStatus(cb): () => void`, `on.authLocked(cb): () => void`. Les types d'entrée et de sortie auth et routeurs sont définis en tâches 5 et 9 ; les déclarer ici avec leurs champs exacts tirés de ces tâches.
- Produit : `SettingsPatchSchema` (zod) : `mica?: boolean`, `businessName?: string` (après `trim`, 1 à 60 caractères), objet strict.
- Produit : `createIpcRegistry(deps: { ipcMain: IpcMainLike; isUnlocked: () => boolean; isTrustedSender: (url: string) => boolean; logger: Logger }): IpcRegistry` avec `handle<S extends z.ZodType | null, O>(channel: string, schema: S, handler: (input: S extends z.ZodType ? z.output<S> : void) => O | Promise<O>, opts?: { public?: boolean }): void` et `on(channel: string, handler: () => void, opts?: { public?: boolean }): void`. `IpcMainLike` = sous-ensemble `handle`/`on` d'`ipcMain`, l'événement exposant `senderFrame?.url`.
- Règles de `handle`, dans l'ordre : expéditeur non fiable → `{ ok: false, code: 'INTERNAL' }` + `logger.warn` (canal seulement) ; canal non public et session verrouillée → `LOCKED` ; schéma non respecté → `INVALID_INPUT` avec `detail` = chemins des champs fautifs joints par `, ` (jamais les valeurs) ; `AppError` levée → son `code` et son `detail` ; autre erreur → `INTERNAL` + `logger.error('IPC ' + channel, err)`, sans l'entrée. Le registre n'appelle jamais `touch()` : seul `auth:activity` prolonge la session.

- [ ] **Étape 1 : écrire les tests**

```ts
// registry.test.ts — fakeIpcMain() garde les gestionnaires ; call(channel, arg, url = TRUSTED)
test('renvoie un résultat ok', async () => {
  reg.handle('x:double', z.object({ n: z.number() }), (i) => i.n * 2)
  expect(await ipc.call('x:double', { n: 2 })).toEqual({ ok: true, value: 4 })
})
test('entrée invalide : INVALID_INPUT sans appeler le gestionnaire', async () => {
  const h = vi.fn(); reg.handle('x:h', z.object({ n: z.number() }), h)
  expect(await ipc.call('x:h', { n: 'deux' })).toEqual({ ok: false, code: 'INVALID_INPUT', detail: 'n' })
  expect(h).not.toHaveBeenCalled()
})
test('canal privé bloqué pendant le verrouillage, canal public permis', async () => {
  unlocked = false
  reg.handle('x:prive', null, () => 1); reg.handle('x:public', null, () => 2, { public: true })
  expect(await ipc.call('x:prive')).toEqual({ ok: false, code: 'LOCKED' })
  expect(await ipc.call('x:public')).toEqual({ ok: true, value: 2 })
})
test('AppError garde son code', async () => {
  reg.handle('x:dup', null, () => { throw new AppError('DUPLICATE_NAME') })
  expect(await ipc.call('x:dup')).toEqual({ ok: false, code: 'DUPLICATE_NAME' })
})
test('erreur imprévue : INTERNAL, journal sans les données envoyées', async () => {
  reg.handle('x:boom', z.object({ password: z.string() }), () => { throw new Error('boom') })
  expect(await ipc.call('x:boom', { password: 'secret-value' })).toEqual({ ok: false, code: 'INTERNAL' })
  expect(JSON.stringify(logger.calls)).toContain('x:boom')
  expect(JSON.stringify(logger.calls)).not.toContain('secret-value')
})
test('expéditeur non fiable ignoré', async () => {
  const h = vi.fn(); reg.handle('x:h', null, h, { public: true })
  expect(await ipc.call('x:h', undefined, 'https://evil.example/')).toEqual({ ok: false, code: 'INTERNAL' })
  expect(h).not.toHaveBeenCalled()
})

// schemas.test.ts
test('businessName est nettoyé et limité', () => {
  expect(SettingsPatchSchema.parse({ businessName: '  Cyber Dede  ' })).toEqual({ businessName: 'Cyber Dede' })
  expect(SettingsPatchSchema.safeParse({ businessName: '' }).success).toBe(false)
  expect(SettingsPatchSchema.safeParse({ theme: 'x' }).success).toBe(false)
})
```

- [ ] **Étape 2 : vérifier l'échec** — `npm test -- src/main/ipc src/shared/schemas` → FAIL.

- [ ] **Étape 3 : implémenter `channels.ts`, `api.ts`, `schemas.ts`, `registry.ts`**

- [ ] **Étape 4 : vérifier le succès** — même commande → PASS.

- [ ] **Étape 5 : brancher les gestionnaires et le preload**

`handlers.ts` exporte `registerIpc(reg: IpcRegistry, deps: { appInfo: AppInfo; settings: SettingsService; applyMica: (on: boolean) => void; auth?: AuthService; routers?: RouterService })` ; ce lot branche `app:info` (public), `settings:get` (public, pour afficher le nom de l'entreprise sur l'écran de connexion) et `settings:set` (privé ; appelle `applyMica(s.mica && micaSupported)` après enregistrement). En attendant la tâche 5, `isUnlocked` renvoie `true`. Le preload construit l'objet `MikroApi` à partir de `INVOKE`, `SEND` et `EVENTS` (`ipcRenderer.invoke`, `ipcRenderer.send`, `ipcRenderer.on` + désabonnement) et l'expose par `contextBridge.exposeInMainWorld('mikro', api)`. `renderer/src/api.ts` déclare `window.mikro: MikroApi` et exporte `api`. Au démarrage, la fenêtre utilise `settings.mica && supportsMica(...)`.
`SettingsPage` : `TabList` « Routeurs », « Apparence », « Compte » (les onglets Routeurs et Compte affichent « À venir » jusqu'aux tâches 5 et 10). `AppearanceTab` : interrupteur « Effet Mica (Windows 11) », désactivé avec l'aide « Disponible sous Windows 11 uniquement » si `micaSupported` est faux ; champ « Nom de l'entreprise » enregistré à la perte du focus ; une notification discrète en bas à droite (`Toaster` Fluent, position `bottom-end`) confirme « Réglage enregistré ». L'interface relit `settings` après `set` et met à jour le fond de la coquille.

- [ ] **Étape 6 : vérifier à l'écran** — `npm run dev` : désactiver Mica dans Réglages › Apparence → le fond devient uni immédiatement ; le réactiver → Mica revient ; relancer l'application → le choix est conservé.

- [ ] **Étape 7 : commit** — `git commit -m "Lot 1 : registre IPC vérifié, preload, réglages Apparence"`.

---

### Tâche 5 : compte gérant (création, connexion, verrouillage automatique)

**Fichiers :**
- Créer : `src/main/auth/password.ts`, `src/main/auth/auth-service.ts`, `src/renderer/src/auth/SetupScreen.tsx`, `src/renderer/src/auth/LoginScreen.tsx`, `src/renderer/src/auth/AuthGate.tsx`, `src/renderer/src/hooks/useActivityPing.ts`, `src/renderer/src/pages/settings/AccountTab.tsx`
- Modifier : `src/shared/api.ts`, `src/shared/schemas.ts`, `src/main/ipc/handlers.ts`, `src/main/index.ts`, `src/renderer/src/App.tsx`, `src/renderer/src/shell/AppShell.tsx`, `src/shared/i18n/fr.ts`
- Test : `src/main/auth/password.test.ts`, `src/main/auth/auth-service.test.ts`, ajouts dans `src/shared/schemas.test.ts` et `src/main/ipc/registry.test.ts`

**Interfaces :**
- Consomme : `DB`, `AuditService`, `AppError`, `IpcRegistry`.
- Produit (partagé) : `interface AuthState { hasAccount: boolean; unlocked: boolean; managerName: string | null; retryAfterMs: number }` ; `SetupInput { managerName: string; password: string }` ; `LoginInput { password: string }` ; `ChangePasswordInput { current: string; next: string }` ; schémas `SetupSchema` (nom après `trim` de 1 à 60 caractères, mot de passe de 8 à 128), `LoginSchema` (1 à 128), `ChangePasswordSchema` (`current` 1–128, `next` 8–128).
- Produit : `hashPassword(password: string): Promise<string>` au format `scrypt$32768$8$3$<sel base64>$<hash base64>` (`maxmem` 64 Mio) ; `verifyPassword(password: string, stored: string): Promise<boolean>` (paramètres lus dans `stored`, `timingSafeEqual`, format invalide → `false`).
- Produit : `class AuthService extends EventEmitter` (événement `'locked'` avec `AuthState`) : `constructor(db: DB, audit: AuditService, opts?: { idleMs?: number /* 600 000 */; maxAttempts?: number /* 5 */; blockMs?: number /* 60 000 */ })`, `state(): AuthState`, `setup(i: SetupInput): Promise<AuthState>` (`ACCOUNT_EXISTS` si un utilisateur existe ; crée le rôle `gerant` ; déverrouille ; audit `auth.setup`), `login(i: LoginInput): Promise<AuthState>` (`NO_ACCOUNT`, `BAD_PASSWORD`, `TOO_MANY_ATTEMPTS` avec `detail` = secondes restantes ; 5 échecs consécutifs → blocage de 60 s et audit `auth.lockout`), `lock(): AuthState`, `touch(): void` (relance le délai de 10 min si la session est déverrouillée), `isUnlocked(): boolean`, `changePassword(i: ChangePasswordInput): Promise<void>` (`BAD_PASSWORD` ; audit `auth.password-changed`). Le temps vient de `Date.now()` et `setTimeout` (simulables avec `vi.useFakeTimers`).

- [ ] **Étape 1 : écrire les tests**

```ts
// password.test.ts
test('hacher puis vérifier', async () => {
  const h = await hashPassword('motdepasse1')
  expect(h).toMatch(/^scrypt\$32768\$8\$3\$/)
  expect(await verifyPassword('motdepasse1', h)).toBe(true)
  expect(await verifyPassword('motdepasse2', h)).toBe(false)
})
test('deux hachages du même mot de passe diffèrent', async () => {
  expect(await hashPassword('motdepasse1')).not.toBe(await hashPassword('motdepasse1'))
})
test('format inconnu : faux, sans exception', async () => expect(await verifyPassword('x', 'n/importe/quoi')).toBe(false))

// auth-service.test.ts — new AuthService(migratedDb(), audit)
test('base neuve : aucun compte', () => expect(auth.state()).toEqual({ hasAccount: false, unlocked: false, managerName: null, retryAfterMs: 0 }))
test('setup crée le gérant et déverrouille', async () => {
  expect(await auth.setup({ managerName: 'Dede', password: 'motdepasse1' })).toEqual({ hasAccount: true, unlocked: true, managerName: 'Dede', retryAfterMs: 0 })
  expect(db.prepare('select role from users').pluck().get()).toBe('gerant')
  expect(audit.recent(1)[0].action).toBe('auth.setup')
  await expect(auth.setup({ managerName: 'X', password: 'motdepasse2' })).rejects.toMatchObject({ code: 'ACCOUNT_EXISTS' })
})
test('connexion : bon et mauvais mot de passe', async () => {
  await auth.setup(...); auth.lock()
  await expect(auth.login({ password: 'faux-mdp' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  expect((await auth.login({ password: 'motdepasse1' })).unlocked).toBe(true)
})
test('5 échecs bloquent 60 s, même avec le bon mot de passe', async () => {
  vi.useFakeTimers(); await auth.setup(...); auth.lock()
  for (let i = 0; i < 5; i++) await expect(auth.login({ password: 'faux' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  await expect(auth.login({ password: 'motdepasse1' })).rejects.toMatchObject({ code: 'TOO_MANY_ATTEMPTS', detail: '60' })
  expect(auth.state().retryAfterMs).toBe(60_000)
  vi.advanceTimersByTime(60_001)
  expect((await auth.login({ password: 'motdepasse1' })).unlocked).toBe(true)
})
test('verrouillage après 10 minutes sans activité', async () => {
  vi.useFakeTimers(); await auth.setup(...); const onLocked = vi.fn(); auth.on('locked', onLocked)
  vi.advanceTimersByTime(599_000); expect(auth.isUnlocked()).toBe(true)
  auth.touch(); vi.advanceTimersByTime(599_000); expect(auth.isUnlocked()).toBe(true)
  vi.advanceTimersByTime(2_000); expect(auth.isUnlocked()).toBe(false)
  expect(onLocked).toHaveBeenCalledTimes(1)
})
test('changer le mot de passe exige l\'actuel', async () => {
  await auth.setup(...)
  await expect(auth.changePassword({ current: 'faux', next: 'nouveau-mdp' })).rejects.toMatchObject({ code: 'BAD_PASSWORD' })
  await auth.changePassword({ current: 'motdepasse1', next: 'nouveau-mdp' }); auth.lock()
  expect((await auth.login({ password: 'nouveau-mdp' })).unlocked).toBe(true)
})
```
Dans `registry.test.ts`, ajouter (point d'attention 3) : `test('les appels IPC ne prolongent pas la session')` — avec un `AuthService` réel déverrouillé et le registre branché sur `auth.isUnlocked`, appeler un canal privé toutes les 30 s pendant 10 min 1 s (`vi.advanceTimersByTime`) → l'appel suivant renvoie `LOCKED`.
Dans `schemas.test.ts` : `SetupSchema` refuse `password: 'court'` et accepte `managerName: '  Dede '` → `'Dede'`.

- [ ] **Étape 2 : vérifier l'échec** — `npm test -- src/main/auth src/main/ipc src/shared/schemas` → FAIL.

- [ ] **Étape 3 : implémenter `password.ts` et `auth-service.ts`**

- [ ] **Étape 4 : vérifier le succès** — même commande → PASS.

- [ ] **Étape 5 : brancher**

`handlers.ts` : `auth:state`, `auth:setup`, `auth:login` publics ; `auth:lock`, `auth:change-password` privés ; `auth:activity` par `reg.on` → `auth.touch()`. Le registre utilise désormais `auth.isUnlocked`. `index.ts` : `auth.on('locked', s => win.webContents.send(EVENTS.authLocked, s))` ; `powerMonitor.on('lock-screen' | 'suspend', () => auth.lock())`.
Interface : `AuthGate` lit `auth.state()` au chargement et s'abonne à `on.authLocked`. Sans compte : `SetupScreen` (« Créer le compte gérant » : nom, mot de passe, confirmation ; validation immédiate avec les schémas partagés et le message « Les deux mots de passe ne correspondent pas » ; bouton principal « Créer le compte » à droite). Compte verrouillé : `LoginScreen` (nom de l'entreprise, nom du gérant, champ mot de passe focalisé, « Se connecter » ; en cas de `TOO_MANY_ATTEMPTS`, compte à rebours et bouton désactivé). Session ouverte : `AppShell`. La page affichée (`PageId`) vit au-dessus de `AuthGate`, ce qui ramène le gérant sur la même page après reconnexion. `useActivityPing` (dans `AppShell`) : sur `pointerdown`, `keydown` ou `wheel`, appelle `api.auth.activity()` au plus une fois toutes les 30 s. Barre du haut : bouton icône `LockClosed20Regular`, libellé accessible « Verrouiller ». `AccountTab` : formulaire « Changer le mot de passe » (actuel, nouveau, confirmation) et notification de succès.

- [ ] **Étape 6 : vérifier à l'écran** — supprimer `%APPDATA%\MikroDede\data` puis `npm run dev` : écran de création, création, arrivée sur le tableau de bord ; « Verrouiller » → écran de connexion ; 5 mauvais mots de passe → compte à rebours de 60 s ; verrouiller la session Windows (Win+L) puis revenir → MikroDede est verrouillé.

- [ ] **Étape 7 : commit** — `git commit -m "Lot 1 : compte gérant, connexion, verrouillage automatique"`.

---

### Tâche 6 : protocole de l'API RouterOS (encodage des mots et des phrases)

**Fichiers :**
- Créer : `src/main/routeros/protocol.ts`
- Test : `src/main/routeros/protocol.test.ts`

**Interfaces :**
- Produit : `encodeLength(n: number): Buffer` ; `encodeSentence(words: string[]): Buffer` (UTF-8, longueur en octets, mot vide final) ; `class SentenceDecoder { push(chunk: Buffer): string[][] }` (garde les octets incomplets entre deux appels ; un premier octet de longueur ≥ `0xF8` lève une erreur « octet de contrôle ») ; `interface Reply { type: '!re' | '!done' | '!trap' | '!fatal' | '!empty'; tag?: string; attrs: Record<string, string> }` ; `parseReply(words: string[]): Reply` (`=clé=valeur` coupé au deuxième `=` seulement ; `.tag=X` → `tag` ; pour `!fatal`, le mot suivant sans `=` devient `attrs.message`).

Encodage des longueurs : < `0x80` sur 1 octet ; < `0x4000` sur 2 octets OR `0x8000` ; < `0x200000` sur 3 octets OR `0xC00000` ; < `0x10000000` sur 4 octets OR `0xE0000000` ; sinon `0xF0` suivi de 4 octets.

- [ ] **Étape 1 : écrire les tests**

```ts
test.each([
  [0, [0x00]], [0x7f, [0x7f]], [0x80, [0x80, 0x80]], [0x3fff, [0xbf, 0xff]],
  [0x4000, [0xc0, 0x40, 0x00]], [0x1fffff, [0xdf, 0xff, 0xff]],
  [0x200000, [0xe0, 0x20, 0x00, 0x00]], [0xfffffff, [0xef, 0xff, 0xff, 0xff]],
  [0x10000000, [0xf0, 0x10, 0x00, 0x00, 0x00]],
])('encodeLength(%i)', (n, bytes) => expect([...encodeLength(n)]).toEqual(bytes))

test('longueur en octets UTF-8', () => {
  expect([...encodeSentence(['=comment=déc'])]).toEqual([13, ...Buffer.from('=comment=déc'), 0])
})
test('décode une phrase arrivée octet par octet', () => {
  const d = new SentenceDecoder(); const all: string[][] = []
  for (const b of encodeSentence(['!re', '=name=Lot du 13 déc', '.tag=4'])) all.push(...d.push(Buffer.from([b])))
  expect(all).toEqual([['!re', '=name=Lot du 13 déc', '.tag=4']])
})
test('décode plusieurs phrases dans un même paquet', () => {
  const buf = Buffer.concat([encodeSentence(['!re', '=a=1']), encodeSentence(['!done'])])
  expect(new SentenceDecoder().push(buf)).toEqual([['!re', '=a=1'], ['!done']])
})
test('mot long (200 octets) sur deux octets de longueur', () => {
  const w = '=comment=' + 'x'.repeat(191)
  expect(new SentenceDecoder().push(encodeSentence([w]))).toEqual([[w]])
})
test('parseReply', () => {
  expect(parseReply(['!re', '=comment=a=b', '.tag=7'])).toEqual({ type: '!re', tag: '7', attrs: { comment: 'a=b' } })
  expect(parseReply(['!trap', '=message=no such command'])).toEqual({ type: '!trap', attrs: { message: 'no such command' } })
  expect(parseReply(['!fatal', 'session terminated on request'])).toEqual({ type: '!fatal', attrs: { message: 'session terminated on request' } })
})
```

- [ ] **Étape 2 : vérifier l'échec** — `npm test -- src/main/routeros/protocol` → FAIL.
- [ ] **Étape 3 : implémenter `protocol.ts`**
- [ ] **Étape 4 : vérifier le succès** — même commande → PASS.
- [ ] **Étape 5 : commit** — `git commit -m "Lot 1 : protocole de l'API RouterOS"`.

---

### Tâche 7 : client RouterOS (connexion, ouverture de session v6, commandes, délai de 5 s) et faux routeur de test

**Fichiers :**
- Créer : `src/main/routeros/client.ts`, `src/main/routeros/testing/fake-router.ts`
- Test : `src/main/routeros/client.test.ts`

**Interfaces :**
- Consomme : `encodeSentence`, `SentenceDecoder`, `parseReply`, `AppError`.
- Produit : `type Row = Record<string, string>` ; `type Params = Record<string, string | number | boolean>` ; `interface RunOptions { timeoutMs?: number; query?: string[] }` ; `interface ConnectOptions { host: string; port: number; tls: boolean; timeoutMs?: number /* 5000 */ }`.
- Produit : `interface RouterOsSession { run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]>; close(): void; readonly closed: boolean; on(event: 'close', cb: (err?: AppError) => void): this }`.
- Produit : `class RouterOsClient extends EventEmitter implements RouterOsSession` avec `static connect(opts: ConnectOptions): Promise<RouterOsClient>` et `login(username: string, password: string): Promise<void>` ; `openSession(opts: ConnectOptions & { username: string; password: string }): Promise<RouterOsSession>` (connect + login ; ferme le socket en cas d'échec de login).
- Comportement : chaque commande reçoit un `.tag` croissant ; `params` → `=clé=valeur`, booléens en `yes`/`no` ; `query` ajoutés tels quels (`?name=x`) ; réponses `!re` accumulées, `!done` résout, `!empty` résout `[]`, `!trap` rejette `AppError('ROUTER_TRAP', message)` (le `!done` qui suit est ignoré), `!fatal` ferme et rejette tout en `ROUTER_OFFLINE` ; dépassement de `timeoutMs` (défaut 5000) → `ROUTER_TIMEOUT` et la réponse tardive est ignorée ; fermeture du socket → toutes les commandes en cours rejetées en `ROUTER_OFFLINE`, événement `close` émis une fois. Erreurs de connexion : `ECONNREFUSED`, `EHOSTUNREACH`, `ENETUNREACH`, `ENOTFOUND`, `ECONNRESET` → `ROUTER_UNREACHABLE` ; délai de connexion → `ROUTER_TIMEOUT` ; erreur TLS → `ROUTER_TLS_FAILED`. TLS : `tls.connect({ host, port, rejectUnauthorized: false, minVersion: 'TLSv1.2' })` (certificats auto-signés des routeurs, réseau local) ; `setKeepAlive(true, 10_000)`.
- Login : envoyer `/login` avec `=name=` et `=password=` (RouterOS ≥ 6.43). Si `!done` contient `ret` (RouterOS < 6.43), renvoyer `/login` avec `=name=` et `=response=00` suivi du hex de `md5(0x00 + octets UTF-8 du mot de passe + octets de ret décodés en hex)`. Tout `!trap` pendant le login → `ROUTER_AUTH_FAILED`.
- Produit (test et script de démo) : `startFakeRouter(opts?: FakeRouterOptions): Promise<FakeRouter>` avec `FakeRouterOptions { port?: number /* 0 = libre */; username?: string /* 'admin' */; password?: string /* '' */; legacyLogin?: boolean; identity?: string /* 'MikroTik' */; version?: string /* '6.49.18 (long-term)' */; board?: string /* 'hAP ac2' */; handlers?: Record<string, (words: string[]) => string[][] | 'silent'> }` et `FakeRouter { port: number; received: string[][]; dropAll(): void; close(): Promise<void> }`. Commandes intégrées : `/login` (les deux modes), `/system/identity/print`, `/system/resource/print` (`version`, `board-name`), `/silent` (ne répond pas), `/fail` (`!trap` « no such command »), `/nothing` (`!empty` + `!done`) ; commande inconnue → `!trap` « no such command ». Le faux routeur recopie le `.tag` reçu dans chaque phrase de réponse.

- [ ] **Étape 1 : écrire les tests**

```ts
test('ouvre une session (≥ 6.43) et lit l\'identité', async () => {
  const fake = await startFakeRouter({ identity: 'Cyber-1' })
  const s = await openSession({ host: '127.0.0.1', port: fake.port, tls: false, username: 'admin', password: '' })
  expect(await s.run('/system/identity/print')).toEqual([{ name: 'Cyber-1' }])
})
test('ouvre une session par défi MD5 (< 6.43) avec un mot de passe spécial', async () => {
  const fake = await startFakeRouter({ legacyLogin: true, password: 'p@ss=wörd' })
  await expect(openSession({ host: '127.0.0.1', port: fake.port, tls: false, username: 'admin', password: 'p@ss=wörd' })).resolves.toBeDefined()
})
test('mot de passe refusé → ROUTER_AUTH_FAILED', async () => { /* password 'bon', envoyé 'mauvais' */ })
test('port fermé → ROUTER_UNREACHABLE', async () => { /* démarrer puis fermer un faux routeur, se connecter à son port */ })
test('routeur muet au login → ROUTER_TIMEOUT', async () => { /* handlers: { '/login': () => 'silent' }, timeoutMs: 200 */ })
test('commande sans réponse → ROUTER_TIMEOUT', async () => {
  await expect(s.run('/silent', {}, { timeoutMs: 200 })).rejects.toMatchObject({ code: 'ROUTER_TIMEOUT' })
  expect(await s.run('/system/identity/print')).toHaveLength(1) // la session reste utilisable
})
test('!trap → ROUTER_TRAP avec le message du routeur', async () => {
  await expect(s.run('/fail')).rejects.toMatchObject({ code: 'ROUTER_TRAP', detail: 'no such command' })
})
test('!empty → liste vide', async () => expect(await s.run('/nothing')).toEqual([]))
test('paramètres et étiquette envoyés', async () => {
  fake = await startFakeRouter({ handlers: { '/ip/hotspot/user/add': () => [['!done', '=ret=*1']] } })
  await s.run('/ip/hotspot/user/add', { name: 'abc', disabled: false, 'limit-uptime': '1h' })
  expect(fake.received.at(-1)).toEqual(['/ip/hotspot/user/add', '=name=abc', '=disabled=no', '=limit-uptime=1h', expect.stringMatching(/^\.tag=\d+$/)])
})
test('coupure : commandes en cours rejetées, close émis une fois', async () => {
  const onClose = vi.fn(); s.on('close', onClose)
  const p = s.run('/silent', {}, { timeoutMs: 5000 }); fake.dropAll()
  await expect(p).rejects.toMatchObject({ code: 'ROUTER_OFFLINE' })
  await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1)); expect(s.closed).toBe(true)
})
```

- [ ] **Étape 2 : vérifier l'échec** — `npm test -- src/main/routeros/client` → FAIL.
- [ ] **Étape 3 : implémenter `fake-router.ts` puis `client.ts`**
- [ ] **Étape 4 : vérifier le succès** — même commande → PASS.
- [ ] **Étape 5 : commit** — `git commit -m "Lot 1 : client de l'API RouterOS et faux routeur de test"`.

---

### Tâche 8 : connexion suivie par routeur (file de requêtes, reconnexion 5 s / 15 s / 60 s, contrôle de santé)

**Fichiers :**
- Créer : `src/main/routers/router-connection.ts`, `src/main/routers/testing/fake-session.ts`
- Modifier : `src/shared/api.ts`
- Test : `src/main/routers/router-connection.test.ts`

**Interfaces :**
- Consomme : `RouterOsSession`, `Row`, `Params`, `RunOptions`, `AppError`.
- Produit (partagé) : `type ConnState = 'connecting' | 'online' | 'offline'` ; `interface RouterStatus { id: number; state: ConnState; lastSeenAt: string | null; lastError: ErrorCode | null; nextRetryAt: string | null; identity: string | null; version: string | null }` ; `interface RouterProbe { identity: string; version: string; board: string }`.
- Produit : `interface ConnectionTarget { id: number; host: string; port: number; useTls: boolean; username: string; password: string }` ; `type OpenSession = (t: ConnectionTarget) => Promise<RouterOsSession>` ; `probe(session: RouterOsSession): Promise<RouterProbe>` (`/system/identity/print` → `name` ; `/system/resource/print` → `version`, `board-name`).
- Produit : `class RouterConnection extends EventEmitter` (événement `'status'` avec `RouterStatus`) : `constructor(target: ConnectionTarget, open: OpenSession, opts?: { backoffMs?: number[] /* [5000, 15000, 60000] */; healthMs?: number /* 30000 */; timeoutMs?: number /* 5000 */ })`, `start(): void`, `stop(): Promise<void>`, `status(): RouterStatus`, `run(command: string, params?: Params, opts?: RunOptions): Promise<Row[]>`, `reconnectNow(): void`.
- Règles : `start` → `connecting` puis `open` ; succès → `probe`, état `online`, `identity`/`version` renseignés, `lastSeenAt` à chaque réponse réussie ; échec n°k (compté depuis le dernier succès) → `offline`, `lastError` = code, prochaine tentative après `backoffMs[min(k-1, 2)]`, `nextRetryAt` renseigné. `run` hors ligne → rejet immédiat `ROUTER_OFFLINE` ; sinon file d'attente : une seule commande à la fois, dans l'ordre d'arrivée. Une commande qui finit en `ROUTER_TIMEOUT` ou `ROUTER_OFFLINE` ferme la session et déclenche le cycle de reconnexion ; `ROUTER_TRAP` laisse la session ouverte. Événement `close` de la session → `offline` + reconnexion. Contrôle de santé : toutes les `healthMs`, si la file est vide, `run('/system/identity/print')`. `stop` annule minuteries et tentatives et ferme la session ; aucune tentative après `stop`. `reconnectNow` remet le compteur à zéro et tente aussitôt. Un événement `status` est émis à chaque changement d'état et à chaque mise à jour de `lastSeenAt` par le contrôle de santé.
- `FakeSession` (test) : `constructor(run: (command: string, params?: Params) => Promise<Row[]>)`, implémente `RouterOsSession` ; `drop()` émet `close`. Le même fichier exporte `okRun` : `/system/identity/print` → `[{ name: 'R1' }]`, `/system/resource/print` → `[{ version: '6.49.18', 'board-name': 'hAP' }]`, toute autre commande → `[]`.

- [ ] **Étape 1 : écrire les tests** (`vi.useFakeTimers()` ; `open` est un `vi.fn`)

```ts
test('passe en ligne et retient identité et version', async () => {
  const c = new RouterConnection(target, async () => new FakeSession(okRun)); c.start()
  await vi.waitFor(() => expect(c.status()).toMatchObject({ state: 'online', identity: 'R1', version: '6.49.18' }))
})
test('réessaie après 5 s, 15 s, puis toutes les 60 s', async () => {
  const open = vi.fn().mockRejectedValue(new AppError('ROUTER_UNREACHABLE'))
  const c = new RouterConnection(target, open); c.start(); await vi.advanceTimersByTimeAsync(0)
  expect(c.status()).toMatchObject({ state: 'offline', lastError: 'ROUTER_UNREACHABLE' })
  await vi.advanceTimersByTimeAsync(4_999); expect(open).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1); expect(open).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(15_000); expect(open).toHaveBeenCalledTimes(3)
  await vi.advanceTimersByTimeAsync(60_000); expect(open).toHaveBeenCalledTimes(4)
  await vi.advanceTimersByTimeAsync(60_000); expect(open).toHaveBeenCalledTimes(5)
})
test('le délai repart de 5 s après une connexion réussie', async () => { /* échec, succès, coupure → nouvelle tentative 5 s après la coupure */ })
test('une commande à la fois, dans l\'ordre', async () => {
  // run de la session : la 1re commande attend une promesse contrôlée ; la 2e ne démarre qu'après sa résolution
})
test('hors ligne : rejet immédiat ROUTER_OFFLINE', async () => { /* open rejette ; run → ROUTER_OFFLINE */ })
test('un délai dépassé ferme la session et relance la connexion', async () => {
  /* session.run rejette ROUTER_TIMEOUT → état offline, session.close appelé, open rappelé 5 s plus tard */
})
test('une erreur !trap garde la session ouverte', async () => { /* run rejette ROUTER_TRAP → état online */ })
test('coupure de la session → hors ligne puis reconnexion', async () => { /* session.drop() */ })
test('contrôle de santé toutes les 30 s', async () => {
  /* en ligne ; avancer 30 000 → run('/system/identity/print') appelé une fois de plus et lastSeenAt mis à jour */
})
test('stop annule les tentatives', async () => {
  /* open rejette ; stop() ; avancer 120 000 → open appelé une seule fois */
})
```

- [ ] **Étape 2 : vérifier l'échec** — `npm test -- src/main/routers/router-connection` → FAIL.
- [ ] **Étape 3 : implémenter `fake-session.ts` puis `router-connection.ts`**
- [ ] **Étape 4 : vérifier le succès** — même commande → PASS (trois exécutions d'affilée, pour écarter un test instable).
- [ ] **Étape 5 : commit** — `git commit -m "Lot 1 : connexion suivie par routeur, file et reconnexion"`.

---

### Tâche 9 : service Routeurs (enregistrement chiffré, test de connexion, audit, canaux IPC)

**Fichiers :**
- Créer : `src/main/secrets/secret-box.ts`, `src/main/secrets/testing.ts`, `src/main/routers/router-repository.ts`, `src/main/routers/router-service.ts`
- Modifier : `src/shared/api.ts`, `src/shared/schemas.ts`, `src/main/ipc/handlers.ts`, `src/main/index.ts`
- Test : `src/main/routers/router-repository.test.ts`, `src/main/routers/router-service.test.ts`, ajouts dans `src/shared/schemas.test.ts`

**Interfaces :**
- Consomme : `DB`, `AuditService`, `AppError`, `RouterConnection`, `OpenSession`, `probe`, `openSession`, `RouterStatus`, `RouterProbe`, et pour les tests `FakeSession` et `okRun` (tâche 8).
- Produit (partagé) : `RouterInput { name: string; host: string; port: number; useTls: boolean; username: string; password: string; hotspotName: string; currency: string }` ; `RouterUpdateInput` = les mêmes champs + `id: number`, avec `password: string | null` (`null` = inchangé ; `''` = mot de passe vide, valeur d'usine de MikroTik) ; `RouterTestInput { id: number | null; host: string; port: number; useTls: boolean; username: string; password: string | null }` (`null` = mot de passe enregistré du routeur `id`) ; `RouterView` = `RouterInput` sans `password`, plus `id`, `createdAt`, `updatedAt`. Schémas : `RouterInputSchema`, `RouterUpdateSchema`, `RouterTestSchema`, `IdSchema` (`{ id: entier ≥ 1 }`). Règles : `name` après `trim` 1–40 ; `host` après `trim` 1–253 et `/^[A-Za-z0-9.-]+$/` ; `port` entier 1–65535 ; `username` après `trim` 1–64 ; `password` 0–128 ; `hotspotName` après `trim` 0–40 ; `currency` après `trim` 1–8.
- Produit : `interface SecretBox { encrypt(plain: string): Buffer; decrypt(blob: Buffer): string }` ; `createSafeStorageBox(ss: { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string }): SecretBox` (lève une erreur si le chiffrement est indisponible) ; `fakeSecretBox(): SecretBox` (test ; le chiffré ne contient pas le texte clair).
- Produit : `interface RouterRow { id: number; name: string; host: string; port: number; useTls: boolean; username: string; passwordEnc: Buffer; hotspotName: string; currency: string; createdAt: string; updatedAt: string }` ; `type NewRouterRow = Omit<RouterRow, 'id' | 'createdAt' | 'updatedAt'>` ; `class RouterRepository { constructor(db: DB); list(): RouterRow[] /* tri par nom */; get(id: number): RouterRow | undefined; insert(r: NewRouterRow): number; update(id: number, r: NewRouterRow): void /* met à jour updated_at */; delete(id: number): boolean }` ; violation d'unicité → `AppError('DUPLICATE_NAME')`.
- Produit : `class RouterService extends EventEmitter` (événement `'status'`) : `constructor(deps: { repo: RouterRepository; secrets: SecretBox; audit: AuditService; open: OpenSession; connectionOptions?: ConstructorParameters<typeof RouterConnection>[2] })`, `list(): RouterView[]`, `create(i: RouterInput): RouterView`, `update(i: RouterUpdateInput): RouterView`, `remove(id: number): Promise<void>`, `test(i: RouterTestInput): Promise<RouterProbe>`, `statuses(): RouterStatus[]`, `reconnect(id: number): void`, `startAll(): void`, `stopAll(): Promise<void>`, `connection(id: number): RouterConnection` (pour les lots suivants). `NOT_FOUND` pour un `id` inconnu. Audit : `router.create` et `router.update` avec le détail `"<nom> (<host>:<port>)"`, `router.delete` avec `"<nom>"`. `update` arrête puis relance la connexion avec les nouveaux paramètres. `test` ouvre une session temporaire, appelle `probe`, puis la ferme ; `id` et `password` tous deux `null` → `INVALID_INPUT`.

- [ ] **Étape 1 : écrire les tests**

```ts
// router-service.test.ts — base migrée, fakeSecretBox, open = vi.fn(async () => new FakeSession(okRun))
const input = { name: 'Cyber 1', host: '192.168.88.1', port: 8728, useTls: false, username: 'admin', password: 'secret', hotspotName: 'Dede WiFi', currency: 'Ar' }
test('create chiffre le mot de passe et ne le renvoie jamais', () => {
  const v = svc.create(input)
  expect(v).not.toHaveProperty('password'); expect(v).not.toHaveProperty('passwordEnc')
  const row = repo.get(v.id)!
  expect(row.passwordEnc.toString('utf8')).not.toContain('secret')
  expect(secrets.decrypt(row.passwordEnc)).toBe('secret')
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.create', detail: 'Cyber 1 (192.168.88.1:8728)' })
})
test('create démarre la connexion du routeur', async () => {
  const v = svc.create(input)
  await vi.waitFor(() => expect(svc.statuses().find(s => s.id === v.id)?.state).toBe('online'))
})
test('nom déjà pris, casse ignorée → DUPLICATE_NAME', () => {
  svc.create(input); expect(() => svc.create({ ...input, name: 'cyber 1' })).toThrow(expect.objectContaining({ code: 'DUPLICATE_NAME' }))
})
test('update avec password null garde l\'ancien mot de passe', () => {
  const v = svc.create(input); svc.update({ ...input, id: v.id, password: null, host: '192.168.88.2' })
  expect(secrets.decrypt(repo.get(v.id)!.passwordEnc)).toBe('secret')
})
test('update relance la connexion avec la nouvelle adresse', async () => { /* open rappelé avec host '192.168.88.2' */ })
test('remove arrête la connexion et supprime', async () => {
  const v = svc.create(input); await svc.remove(v.id)
  expect(svc.list()).toEqual([]); expect(svc.statuses()).toEqual([])
  expect(audit.recent(1)[0]).toMatchObject({ action: 'router.delete', detail: 'Cyber 1' })
  await expect(svc.remove(v.id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
})
test('test avec password null utilise le mot de passe enregistré', async () => {
  const v = svc.create(input)
  expect(await svc.test({ id: v.id, host: input.host, port: 8728, useTls: false, username: 'admin', password: null }))
    .toEqual({ identity: 'R1', version: '6.49.18', board: 'hAP' })
  expect(open).toHaveBeenLastCalledWith(expect.objectContaining({ password: 'secret' }))
})
test('test sans id ni mot de passe → INVALID_INPUT', async () => { /* id null, password null */ })
test('un routeur éteint ne gêne pas les autres', async () => {
  open.mockImplementation(async (t) => { if (t.host === '10.0.0.1') throw new AppError('ROUTER_UNREACHABLE'); return new FakeSession(okRun) })
  const a = svc.create({ ...input, name: 'A', host: '10.0.0.1' }); const b = svc.create({ ...input, name: 'B' })
  await vi.waitFor(() => {
    expect(svc.statuses().find(s => s.id === a.id)?.state).toBe('offline')
    expect(svc.statuses().find(s => s.id === b.id)?.state).toBe('online')
  })
})
test('le mot de passe n\'apparaît ni dans les vues ni dans l\'audit', () => {
  const v = svc.create(input); svc.update({ ...input, id: v.id, password: 'autre-secret' })
  const dump = JSON.stringify([svc.list(), svc.statuses(), audit.recent(10)])
  expect(dump).not.toContain('secret')
})
test('startAll démarre chaque routeur enregistré', async () => { /* 2 lignes insérées par le repo → open appelé 2 fois */ })

// schemas.test.ts
test('RouterInputSchema', () => {
  expect(RouterInputSchema.parse({ ...input, host: ' 192.168.88.1 ' }).host).toBe('192.168.88.1')
  expect(RouterInputSchema.safeParse({ ...input, host: 'routeur principal' }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...input, port: 0 }).success).toBe(false)
  expect(RouterInputSchema.safeParse({ ...input, password: '' }).success).toBe(true)
})
```
`router-repository.test.ts` : insertion puis lecture (booléen `useTls` et `Buffer` restitués), `list` triée par nom, `delete` d'un id absent → `false`.

- [ ] **Étape 2 : vérifier l'échec** — `npm test -- src/main/routers src/shared/schemas` → FAIL.
- [ ] **Étape 3 : implémenter `secret-box.ts`, `testing.ts`, `router-repository.ts`, `router-service.ts`**
- [ ] **Étape 4 : vérifier le succès** — `npm test` → tous les tests passent.

- [ ] **Étape 5 : brancher**

`handlers.ts` : `routers:list`, `routers:create`, `routers:update`, `routers:remove`, `routers:test`, `routers:statuses`, `routers:reconnect` (tous privés, avec leurs schémas). `index.ts` : `createSafeStorageBox(safeStorage)` (indisponible → `dialog.showErrorBox` puis `app.quit()`) ; `RouterService` avec `open = (t) => openSession({ host: t.host, port: t.port, tls: t.useTls, username: t.username, password: t.password })` ; `startAll()` au démarrage, sans attendre le déverrouillage ; `routers.on('status', s => win.webContents.send(EVENTS.routerStatus, s))` ; `stopAll()` avant `db.close()` à la fermeture.

- [ ] **Étape 6 : commit** — `git commit -m "Lot 1 : service Routeurs, mots de passe chiffrés, canaux IPC"`.

---

### Tâche 10 : écrans Routeurs (Réglages, sélecteur et état en haut, tableau de bord)

**Fichiers :**
- Créer : `scripts/fake-router.ts`, `src/renderer/src/hooks/useRouters.ts`, `src/renderer/src/hooks/useRouterStatuses.ts`, `src/renderer/src/shell/RouterPicker.tsx`, `src/renderer/src/components/StatusBadge.tsx`, `src/renderer/src/pages/settings/RoutersTab.tsx`, `src/renderer/src/pages/settings/RouterDialog.tsx`, `src/renderer/src/components/ConfirmDialog.tsx`
- Modifier : `src/renderer/src/pages/DashboardPage.tsx`, `src/renderer/src/shell/AppShell.tsx`, `src/renderer/src/pages/settings/SettingsPage.tsx`, `src/shared/i18n/fr.ts`

**Interfaces :**
- Consomme : `api.routers.*`, `api.on.routerStatus`, schémas `RouterInputSchema`/`RouterUpdateSchema`, `errorMessage`.
- Produit : `useRouters(): { routers: RouterView[]; reload(): Promise<void> }` ; `useRouterStatuses(): Map<number, RouterStatus>` (lecture initiale par `statuses()`, puis événements) ; `StatusBadge({ status }: { status: RouterStatus | undefined })` : Badge Fluent `success` « En ligne », `warning` « Connexion… », `danger` « Hors ligne », toujours avec le texte (jamais la couleur seule) ; `ConfirmDialog({ title, message, confirmLabel, onConfirm })`.
- `scripts/fake-router.ts` : `startFakeRouter({ port: Number(process.argv[2] ?? 8728) })`, affiche « Faux routeur MikroTik sur 127.0.0.1:<port> (utilisateur admin, mot de passe vide) », s'arrête avec Ctrl+C.

- [ ] **Étape 1 : onglet Routeurs**

`RoutersTab` : bouton principal « Ajouter un routeur » à droite ; `DataGrid` Fluent triable avec les colonnes Nom, Adresse (`host:port`, puis « SSL » si `useTls`), Utilisateur, Devise, État (`StatusBadge`) et Actions (« Modifier », « Supprimer »). Sans routeur : texte « Aucun routeur. Ajoutez votre premier MikroTik. » et le même bouton. « Supprimer » ouvre `ConfirmDialog` : titre « Supprimer le routeur », message « Supprimer « {name} » de MikroDede ? Le routeur lui-même n'est pas modifié. », bouton « Supprimer ».
`RouterDialog` (ajout et modification), libellés au-dessus des champs : « Nom », « Adresse IP », « Port API » (8728 par défaut), interrupteur « Connexion chiffrée (SSL) » (bascule le port entre 8728 et 8729 tant que le gérant ne l'a pas modifié lui-même), « Utilisateur », « Mot de passe » (en modification : case « Changer le mot de passe » qui révèle le champ ; décochée, l'appel envoie `password: null`), « Nom du hotspot », « Devise » (« Ar » par défaut). Validation immédiate par les schémas partagés, message sous le champ. Bouton secondaire « Tester la connexion » : `MessageBar` de succès « Connecté à {identity} — RouterOS {version}, {board} », ou d'erreur avec `errorMessage(code, detail)`. Bouton principal « Enregistrer » à droite, jamais bloqué par un test échoué (le routeur peut être éteint au moment de la saisie). Après enregistrement ou suppression : notification « Routeur enregistré » ou « Routeur supprimé ». Ctrl+Entrée valide le dialogue.

- [ ] **Étape 2 : barre du haut et tableau de bord**

`RouterPicker` (barre du haut, `no-drag`) : `Dropdown` Fluent listant les routeurs avec leur `StatusBadge` ; sous le nom du routeur choisi, « Dernière réponse : il y a {n} s » (rafraîchi toutes les 5 s ; « jamais » si `lastSeenAt` est nul) ; sans routeur : lien « Ajouter un routeur » vers Réglages › Routeurs. Le routeur choisi est gardé dans `localStorage` (`mikrodede.selectedRouter`) ; s'il a été supprimé, le premier de la liste est choisi. `DashboardPage` : une carte (`Card` Fluent) par routeur avec le nom, `host:port`, `StatusBadge`, l'identité, la version de RouterOS, la dernière réponse, le message d'erreur s'il est hors ligne, et le bouton « Reconnecter » (`routers.reconnect`) s'il est hors ligne ; les cartes se rangent sur plusieurs colonnes selon la largeur.

- [ ] **Étape 3 : essayer avec le faux routeur**

Run (terminal 1) : `npm run fake-router` ; (terminal 2) : `npm run dev`.
Parcours attendu : Réglages › Routeurs › « Ajouter un routeur » : Nom `Test`, Adresse `127.0.0.1`, Utilisateur `admin`, mot de passe vide → « Tester la connexion » affiche « Connecté à MikroTik — RouterOS 6.49.18 (long-term), hAP ac2 » → « Enregistrer » → badge « En ligne » dans la liste, la barre du haut et le tableau de bord. Arrêter le faux routeur (Ctrl+C) → « Hors ligne » dans la seconde qui suit. Le relancer → « En ligne » à la tentative suivante (au plus 60 s), ou tout de suite avec « Reconnecter ». Un mauvais mot de passe au test → « Utilisateur ou mot de passe du routeur refusé. » Supprimer → confirmation puis disparition partout.

- [ ] **Étape 4 : vérifications** — `npm test` → PASS ; `npm run typecheck` → aucune erreur.

- [ ] **Étape 5 : commit** — `git commit -m "Lot 1 : écrans Routeurs, sélecteur et état des routeurs, tableau de bord"`.

---

### Tâche 11 : vérification finale du lot 1 (version compilée, mesures, guide)

**Fichiers :**
- Créer : `README.md`
- Modifier : `src/main/index.ts` (une mesure de démarrage dans le journal)

- [ ] **Étape 1 : mesure de démarrage**

Dans `index.ts`, noter `performance.now()` au chargement du module, puis écrire dans le journal `logger.info('Démarrage', { ms })` sur `did-finish-load` de la fenêtre.

- [ ] **Étape 2 : version compilée**

Run : `npm run build` → aucune erreur ; `npm run start` (lance la version compilée).
Attendu : écran de connexion ou de création de compte ; aucune requête réseau hors du réseau local (onglet Réseau des DevTools ; en version compilée, les ouvrir avec `npm run dev` et comparer) ; la ligne « Démarrage » du journal `%APPDATA%\MikroDede\logs\mikrodede.log` indique moins de 4000 ms.

- [ ] **Étape 3 : mémoire**

Avec l'application ouverte, connectée au faux routeur, depuis 2 minutes : `(Get-Process electron | Measure-Object WorkingSet64 -Sum).Sum / 1MB` → moins de 300. Passer d'une page à l'autre dans le menu : affichage sans attente perceptible (objectif 300 ms ; en cas de doute, mesurer avec l'onglet Performance des DevTools).

- [ ] **Étape 4 : sécurité**

Dans la console DevTools de la fenêtre : `typeof require` → `"undefined"`, `typeof process` → `"undefined"`, `Object.keys(window.mikro)` → `["app","auth","settings","routers","on"]`. `window.open('https://example.com')` → `null`, aucune fenêtre ouverte.

- [ ] **Étape 5 : README**

En français : prérequis (Node 26, npm 11), `npm install` puis `npm approve-scripts electron`, `npm run dev`, `npm test`, `npm run fake-router`, emplacement des données (`%APPDATA%\MikroDede` : base, sauvegardes, journal), conseil RouterOS (créer un utilisateur dédié au groupe limité aux droits nécessaires ; pour SSL, installer un certificat et activer `api-ssl` sur le port 8729).

- [ ] **Étape 6 : commit** — `git commit -m "Lot 1 : vérification finale et guide de démarrage"`.
