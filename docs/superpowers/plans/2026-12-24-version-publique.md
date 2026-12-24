# Version publique : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tapakila 0.3.0, gratuit et réglable pour n'importe quel commerce, sur RouterOS 6 et 7.

**Architecture:** nom et devise dans `settings`, logo dans une table à part. `BusinessGate` montre l'écran du commerce tant que le nom ou la devise manque. La devise est copiée dans `cash_sessions` à l'ouverture : la constante `CASH_CURRENCY` disparaît.

**Tech Stack:** TypeScript, better-sqlite3, zod, Fluent UI v9, Vitest, `nativeImage` d'Electron. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-version-publique-design.md`

## Global Constraints

- Textes français dans `fr.ts`, 14 px au moins. Commits et envois sur `main`, sans branche.
- Devise : 1 à 8 caractères. Montants : 0 à 1 000 000 000, deux décimales au plus.
- Logo : PNG ou JPEG, 10 Mo au plus, réduit à 600 × 300 px.
- Un PC déjà installé garde « Dede Services », son logo et `Ar`.

## Review Focus

1. Mise à jour d'un PC déjà installé, caisse ouverte : rien ne change, ni nom, ni logo, ni attendu (tâches 1 et 2).
2. Coupure entre la création du compte et l'écran du commerce : l'écran revient (tâche 3).
3. « 12,50 » en euros accepté, « 12,5 » en ariary refusé, « 1.500 » lu comme 1500 à la caisse et en PPPoE (tâche 2).
4. Image illisible, énorme ou très large : refusée ou contenue dans le ticket (tâches 1 et 2).
5. Routeur 7 neuf en mode `home` : profil refusé avec la commande à taper, jamais créé sans expiration (tâche 4).

### Task 1: Nom, devise et logo

**Files:** Create `migrations/007_commerce.sql`, `src/shared/currency.ts` + test, `src/main/business/logo-service.ts` + test ; Modify `migrations.ts`, `settings-service.ts` + test, `api.ts`, `schemas.ts`, `channels.ts`, `result.ts`, `handlers.ts` + test, `preload/index.ts`, `main/index.ts`.

**Interfaces:** `UiSettings.currency: string` (`''` : à choisir) ; `wholeOnly(currency): boolean`, `CURRENCIES: readonly string[]`, `parseAmount(text, currency): number | null`, `amountRule(currency): string` ; `LogoService { png(): Buffer | null; url(): string | null; choose(): Promise<string | null>; remove(): null }` ; `api.business { logo, chooseLogo, removeLogo }` ; codes `CURRENCY_LOCKED`, `LOGO_INVALID`.

- [ ] Tests, échec, code, succès, commit.

### Task 2: Caisse et impressions

**Files:** Modify `cash-{service,repository,report}.ts` + test, `format.ts`, `print-engine.ts`, `print-service.ts`, `sheet-html.ts` + test, `report-page.ts`, `cash-view.ts` + test, `pppoe-view.ts` + test, écrans Caisse et PPPoE.

**Interfaces:** `CashFigures.currency`, `CashState.currency`, `CashHistory.totals: { currency, missing, extra }[]` ; `PrintEngine.logoUrl: string | null` ; `checkClose(form, session)`, `checkMove(kind, form, currency)`, `checkPay(sub, form, today, currency)`, `checkSubscriber(form, mode, currency)`.

- [ ] Tests, échec, code, succès, commit.

### Task 3: Premier lancement et Réglages

**Files:** Create `auth/{BusinessGate,BusinessScreen}.tsx`, `components/LogoPicker.tsx`, `pages/settings/BusinessTab.tsx` ; Modify `App.tsx`, `SettingsPage.tsx`, `routes.ts`, `AppearanceTab.tsx`, `TicketsTab.tsx`, `RouterDialog.tsx`, `router-form.ts` + test, `AboutDialog.tsx`, `fr.ts`.

- [ ] Tests, écrans, essai dans l'application, commit.

### Task 4: RouterOS 7

**Files:** Create `src/main/routeros/device-mode.ts`, `src/main/routeros/routeros7.test.ts` ; Modify `errors.ts`, `router-connection.ts`, `profile-service.ts` + test, `fake-hotspot.ts`, `scripts/fake-router.ts`, `RouterDialog.tsx`.

**Interfaces:** `blockedFeatures(run): Promise<string[]>` (`hotspot`, `scheduler`) ; `RouterProbe.blocked: string[]` ; code `ROUTER_DEVICE_MODE`, détail = commande.

- [ ] Tests, échec, code, succès, commit.

### Task 5: Conditions, documentation, version

**Files:** Create `LICENSE.txt` ; Modify `electron-builder.yml`, `check-package.cjs`, `package.json`, `README.md`, `docs/cahier-des-charges.md`, `scripts/guide/{captures,contenu}.mjs`, guide PDF.

- [ ] Installateur construit, guide refait, commit.
