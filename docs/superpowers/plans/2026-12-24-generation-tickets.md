# Génération de tickets : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** générer des lots de tickets fiables, repris après coupure et annulables.

**Architecture:** `TicketRepository` (SQLite) garde lots et codes ; `TicketService` envoie en arrière-plan par `RouterService.connection(id)` et émet `progress` ; l'écran suit par événement IPC.

**Tech Stack:** TypeScript, better-sqlite3, zod, Fluent UI v9, Vitest. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-generation-tickets-design.md`

## Global Constraints

- Quantité 1 à 500 ; longueur 4 à 12 ; au moins 1 000 codes possibles par ticket.
- Textes français dans `fr.ts`, 14 px au moins. Commits sur `main`.

## Review Focus

1. Délai dépassé alors que le routeur a créé le ticket : la reprise ne crée pas de doublon (tâche 2).
2. Code déjà pris, y compris par un autre lot : remplacé, jamais compté deux fois (tâche 2).
3. Annulation d'un lot dont des tickets sont utilisés ou connectés : ils restent (tâche 2).
4. Fermeture du logiciel pendant un envoi : base refermée proprement, lot repris ensuite (tâche 2).
5. Ancienne base du lot 1 : migrée sans perte ; routeur supprimé, lots gardés (tâche 1).

### Task 1: Codes et base

**Files:** Create `migrations/002_tickets.sql`, `src/shared/ticket-codes.ts`, `src/main/tickets/codes.ts`, `src/main/tickets/ticket-repository.ts` ; Modify `api.ts`, `schemas.ts`, `result.ts`, `migrations.ts`.

**Interfaces:** `codeSpace(kind: CodeKind, length: number): number` ; `minLength(kind, quantity): number` ; `randomCode(kind, length): string` ; `TicketRepository { insertBatch; list(routerId); get(id); tickets(id); saveStates(changes); markCancelled(id); codeExists(routerId, code) }`.

- [x] Tests, échec, code, succès, commit.

### Task 2: Service et IPC

**Files:** Create `src/main/tickets/ticket-service.ts` et son test ; Modify `fake-hotspot.ts`, `channels.ts`, `handlers.ts`, `preload/index.ts`, `main/index.ts`.

**Interfaces:** `TicketService extends EventEmitter<{ progress: [BatchView] }> { batches(routerId); tickets(id); create(input): Promise<BatchView>; resume(id): BatchView; cancel(id): Promise<BatchView>; stop(): Promise<void>; idle(): Promise<void> }`. `create` et `resume` rendent la main dès que l'envoi est lancé.

- [x] Tests du Review Focus, échec, code, succès, commit.

### Task 3: Écran

**Files:** Create `hooks/useBatches.ts`, `tickets/ticket-form.ts` et son test, `pages/tickets/TicketsPage.tsx`, `GenerateDialog.tsx`, `BatchDialog.tsx` ; Modify `routes.ts`, `shell-logic.ts`, `AppShell.tsx`, `NavMenu.tsx`, `README.md`.

- [x] Tests du formulaire, écran, essai dans l'application avec le faux routeur, commit.
