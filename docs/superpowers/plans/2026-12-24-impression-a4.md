# Impression A4 : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** imprimer un lot en planches A4 fidèles à l'aperçu.

**Architecture:** `renderSheets` (pur) produit le HTML ; `PrintEngine` (Electron) en fait un PDF en mémoire, l'imprime ou l'enregistre ; `PrintService` applique les règles et garde le dernier document. L'interface montre le PDF dans une iframe `blob:`.

**Tech Stack:** Electron, TypeScript, zod, Fluent UI v9, Vitest. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-impression-a4-design.md`

## Global Constraints

- Normal 3 × 6, petit 4 × 10, marges 8 mm. Réseau 32 caractères, adresse 40, contact 45.
- Textes français dans `fr.ts`, 14 px au moins à l'écran. Commits sur `main`.

## Review Focus

1. Nom, réseau ou adresse contenant `<`, `&` ou `"` : imprimé tel quel (tâche 1).
2. Textes et codes les plus longs permis : rien ne déborde d'un ticket (tâche 1, mesuré dans Chromium).
3. Ticket vendu entre deux impressions : absent, les autres gardent leur numéro (tâche 2).
4. Impression annulée : aucune date écrite (tâche 2).
5. Fichier PDF ouvert ailleurs au moment d'enregistrer : message clair (tâche 2).

### Task 1: Planches et réglages

**Files:** Create `migrations/003_impression.sql`, `src/shared/print.ts`, `src/shared/format.ts`, `src/main/print/sheet-html.ts` + test ; Modify `api.ts`, `schemas.ts`, `settings-service.ts`, `router-repository.ts`, `router-service.ts`.

**Interfaces:** `SHEETS: Record<SheetModel, { columns; rows }>` ; `missingInfo(model, info): PrintField[]` ; `renderSheets(data: SheetData): string` ; `RouterService.setTicketInfo({ id, wifiName, loginAddress }): RouterView`.

- [ ] Tests, échec, code, succès.

### Task 2: Service, moteur, IPC

**Files:** Create `src/main/print/print-service.ts` + test, `src/main/print/print-engine.ts` ; Modify `ticket-service.ts`, `ticket-repository.ts`, `channels.ts`, `handlers.ts`, `preload/index.ts`, `main/index.ts`, `window.ts`, `electron.vite.config.ts`.

**Interfaces:** `TicketService.printable(id): Promise<Printable>`, `markPrinted(id)` ; `PrintService { prepare({ id, model }): Promise<PrintPreview>; print({ id }): Promise<boolean>; save({ id }): Promise<boolean>; clear() }`.

- [ ] Tests, échec, code, succès, commit.

### Task 3: Écran

**Files:** Create `pages/tickets/PrintDialog.tsx`, `pages/settings/TicketsTab.tsx`, `components/SavedInput.tsx` ; Modify `TicketsPage.tsx`, `SettingsPage.tsx`, `AppearanceTab.tsx`, `AppShell.tsx`, `shell-logic.ts`, `README.md`.

- [ ] Écran, essai dans l'application, commit.
