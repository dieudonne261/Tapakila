# Profils et tarifs : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** gérer les profils hotspot de chaque routeur depuis Tapakila.

**Architecture:** des fonctions pures lisent et écrivent le format et les scripts ; `ProfileService` parle au routeur par `RouterService.connection(id)` ; l'écran passe par cinq canaux IPC. Aucune table SQLite.

**Tech Stack:** TypeScript, zod, Fluent UI v9, Vitest. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-profils-tarifs-design.md`

## Global Constraints

- Aucun code repris de Mikhmon ; seul son format de données est partagé.
- Textes en français dans `src/shared/i18n/fr.ts`, 14 px au moins, icônes Fluent.
- Nom de profil : 1 à 40 caractères, lettres sans accent, chiffres, espace, `.`, `_`, `-`.
- Commits sur `main`.

## Review Focus

1. Nom contenant `"` ou `$` : refusé avant d'atteindre un script (tâche 1).
2. Profil modifié alors qu'il a un second prix, un pool ou une file : rien n'est perdu (tâche 2).
3. Expiration à cheval sur un mois, une année ou un 29 février : bonne date (tâche 1, calcul simulé).
4. Échec entre le profil et sa tâche de surveillance : pas de profil créé à moitié, sinon état visible (tâche 2).
5. Changement de routeur pendant un chargement : la réponse de l'ancien est ignorée (tâche 4).

### Task 1: Types, règles, format et scripts

**Files:** Modify `src/shared/api.ts`, `schemas.ts`, `result.ts`, `i18n/fr.ts` ; Create `src/shared/duration.ts`, `src/main/profiles/profile-script.ts` ; Test à côté de chacun.

**Interfaces:**
- `ExpireMode = 'none' | 'remove' | 'remove-record' | 'block' | 'block-record'`
- `ProfileInput { name; rateLimit: string; sharedUsers: number | null; expire: ExpireMode; validity: string; price: number; lockMac: boolean }`
- `ProfileView` = `ProfileInput` avec `price: number | null`, plus `id: string; isDefault: boolean; script: 'tapakila' | 'mikhmon' | 'other' | 'none'; monitored: boolean`
- `ProfileCopyResult { routerId: number; ok: boolean; code?: ErrorCode; detail?: string }`
- `durationSeconds(text: string): number | null`
- `parseOnLogin(script: string): ParsedScript`, `buildOnLogin(input: ProfileInput, secondPrice: string): string`, `buildMonitor(input: ProfileInput): string`
- Codes d'erreur : `PROFILE_EXISTS`, `PROFILE_IN_USE`, `ROUTER_FORBIDDEN`

- [x] Tests : en-têtes Mikhmon des cinq modes ; aller-retour écrire puis lire ; noms refusés ; validité obligatoire avec expiration ; accolades et guillemets équilibrés.
- [x] Échec, code, succès, commit.

### Task 2: Service et faux hotspot

**Files:** Create `src/main/routeros/testing/fake-hotspot.ts`, `src/main/profiles/profile-service.ts` et son test ; Modify `src/main/audit/audit-service.ts`, `scripts/fake-router.ts`.

**Interfaces:** `ProfileService { list(routerId); create(routerId, input); update(routerId, id, input); remove(routerId, id); copy(routerId, id, targets) }`, tous asynchrones ; `createFakeHotspot(seed?): { run; handlers; profiles; schedulers; users }`.

- [x] Tests : les quatre premiers points du Review Focus, doublon, suppression refusée avec nombre, copie partielle, droits insuffisants.
- [x] Ordre : création = tâche puis profil ; modification = profil puis tâche ; suppression = profil puis tâche.
- [x] Échec, code, succès, commit.

### Task 3: Canaux IPC

**Files:** Modify `channels.ts`, `handlers.ts`, `preload/index.ts`, `main/index.ts`, `handlers.test.ts`.

- [x] `profiles:list | create | update | remove | copy`, refusés session verrouillée, entrées validées par zod. Commit.

### Task 4: Écran

**Files:** Create `hooks/useSelectedRouter.ts`, `hooks/useProfiles.ts`, `profiles/profile-form.ts` et son test, `pages/profiles/ProfilesPage.tsx`, `ProfileDialog.tsx`, `CopyProfileDialog.tsx` ; Modify `RouterPicker.tsx`, `AppShell.tsx`, `NavMenu.tsx`.

- [x] Tests du formulaire : débit simple ou avancé, validité en minutes, heures ou jours, prix avec espaces.
- [x] Écran, `npm test`, `npm run typecheck`, `npm run build`, puis essai avec le faux routeur. README. Commit.
