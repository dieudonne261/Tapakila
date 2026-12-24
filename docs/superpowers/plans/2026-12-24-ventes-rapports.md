# Ventes et rapports : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** copier les ventes des routeurs dans la base et en tirer des rapports exportables.

**Architecture:** `SalesSync` lit les routeurs et remplit la table `sales` ; `SalesService` calcule les rapports en SQL et exporte ; l'écran se relit à chaque événement `sales:changed`.

**Tech Stack:** TypeScript, better-sqlite3, zod, Fluent UI v9, SVG, Vitest. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-ventes-rapports-design.md`

## Global Constraints

- Ventes récentes 60 s, lecture complète 1 h. Rapport mensuel sur un an de données : 1 s au plus.
- Textes français dans `fr.ts`, 14 px au moins. Commits sur `main`.

## Review Focus

1. Routeur supprimé puis rajouté : ventes comptées une fois, rattachées au nouveau (tâche 1).
2. Horloge perdue : la vente prend la date voisine, jamais celle du jour par défaut (tâche 1).
3. Vente à 23 h 59 min 50 s, lue après minuit : présente, au bon jour (tâche 1).
4. Prix du profil changé après l'impression : prix imprimé compté (tâche 1).
5. Texte commençant par « = » dans Excel : reste un texte (tâche 2).

### Task 1: Lecture et calculs

**Files:** Create `migrations/004_ventes.sql`, `src/shared/periods.ts` + test, `src/main/routeros/query.ts`, `src/main/sales/{sale-record,sales-repository,sales-sync,sales-service}.ts` + tests ; Modify `ticket-repository.ts`, `fake-hotspot.ts`, `api.ts`, `schemas.ts`, `channels.ts`, `handlers.ts`, `preload/index.ts`, `main/index.ts`.

**Interfaces:** `periodOf(kind, anchor, now): Period` ; `SalesSync { start(); stop(): Promise<void> }` émet `changed` ; `SalesService { report(query): SalesReport; cancel({ id, reason }); silentProfiles(); export({ query, format }): Promise<boolean> }`.

- [ ] Tests, échec, code, succès, commit.

### Task 2: Exports

**Files:** Create `src/main/export/xlsx.ts` + test, `src/main/sales/report-html.ts` + test ; Modify `print-engine.ts`, `print-service.ts`.

- [ ] Tests, échec, code, succès, commit.

### Task 3: Écran

**Files:** Create `components/{Kpi,BarChart}.tsx`, `pages/sales/{SalesPage,CancelSaleDialog}.tsx`, `sales/sales-view.ts` + test ; Modify `DashboardPage.tsx`, `AppShell.tsx`, `NavMenu.tsx`, `fr.ts`, `README.md`.

- [ ] Tests, écran, essai dans l'application, commit.
