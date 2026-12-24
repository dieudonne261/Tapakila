# Tableau de bord et trafic : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** surveiller tous les routeurs et suivre le débit d'une interface.

**Architecture:** `RouterConnection` lit les ressources à chaque contrôle de santé et les publie dans `RouterStatus` ; `MonitorService` lit les connectés et les compteurs ; l'interface calcule débits et alertes dans des fonctions pures.

**Tech Stack:** TypeScript, zod, React, SVG, Vitest. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-24-tableau-de-bord-trafic-design.md`

## Global Constraints

- Tableau de bord 10 s, trafic 2 s, santé 30 s. Alerte au-dessus de 90 % deux fois, fin sous 80 %.
- Textes français dans `fr.ts`, 14 px au moins. Commits sur `main`.

## Review Focus

1. Redémarrage du routeur : compteurs repartis de zéro, aucune pointe dans la courbe (tâche 2).
2. Pointe de processeur d'un seul contrôle : pas d'alerte ; actualisations rapprochées du tableau de bord non comptées (tâche 1).
3. Un routeur lent ou hors ligne ne retarde pas les autres sur le tableau de bord (tâche 1).
4. Interface du hotspot sur un pont : sens inversé, ports du pont compris (tâche 1).
5. Interface choisie disparue (PPPoE coupé) : une autre est proposée, sans erreur (tâche 2).

### Task 1: Surveillance et lecture

**Files:** Create `src/main/monitor/monitor-service.ts` + test ; Modify `router-connection.ts` + test, `api.ts`, `channels.ts`, `handlers.ts`, `preload/index.ts`, `main/index.ts`, `fake-router.ts`, `fake-hotspot.ts`.

**Interfaces:** `RouterStatus.health: RouterHealth | null` avec `{ cpu; memory; uptime; highCpu }` ; `MonitorService { clients(): Promise<ClientCount[]>; interfaces(routerId): Promise<TrafficSample> }`.

- [ ] Tests, échec, code, succès, commit.

### Task 2: Écrans

**Files:** Create `traffic/traffic-series.ts` + test, `components/TrafficChart.tsx`, `pages/traffic/TrafficPage.tsx`, `hooks/useAlerts.ts`, `shell/alerts.ts` + test ; Modify `DashboardPage.tsx`, `AppShell.tsx`, `NavMenu.tsx`, `fr.ts`, `README.md`.

- [ ] Tests, écrans, essai dans l'application, commit.
