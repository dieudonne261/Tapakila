# Connectés en direct : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** suivre les clients en ligne et agir sur leurs tickets.

**Architecture:** `ActiveService` lit et agit par `RouterService.connection(id)` et garde en mémoire les tickets déjà vus ; l'écran interroge par IPC toutes les 10 s.

**Tech Stack:** TypeScript, zod, Fluent UI v9, Vitest. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-connectes-design.md`

## Global Constraints

- Lecture toutes les 10 s, une seule à la fois. Textes français dans `fr.ts`, 14 px au moins. Commits sur `main`.

## Review Focus

1. Horloge du PC différente de celle du routeur : le temps restant suit le routeur (tâche 1).
2. Client parti entre l'affichage et le clic : message clair, aucun autre client touché (tâche 1).
3. Ticket supprimé et recréé avec le même nom, ou première connexion juste après la lecture : date d'expiration à jour (tâche 1).
4. Client en ligne sans ticket (essai gratuit) : affiché, seulement déconnectable (tâche 1).
5. Réponse lente d'un ancien routeur après un changement : jamais affichée (tâche 2).

### Task 1: Lecture et actions

**Files:** Create `src/main/active/active-service.ts` + test, `src/shared/router-time.ts` + test ; Modify `fake-hotspot.ts`, `ticket-repository.ts`, `api.ts`, `schemas.ts`, `channels.ts`, `handlers.ts`, `preload/index.ts`, `main/index.ts`.

**Interfaces:** `ActiveService { list(routerId): Promise<ActiveClient[]>; disabled(routerId): Promise<DisabledTicket[]>; hosts(routerId): Promise<HotspotHost[]>; act({ routerId, user, action }): Promise<void>; removeHost({ routerId, id, mac }): Promise<void> }`.

- [ ] Tests du Review Focus, échec, code, succès, commit.

### Task 2: Écran

**Files:** Create `hooks/usePolling.ts`, `active/active-list.ts` + test, `pages/active/ActivePage.tsx` ; Modify `AppShell.tsx`, `NavMenu.tsx`, `fr.ts`, `README.md`.

- [ ] Tests, écran, essai dans l'application, commit.
