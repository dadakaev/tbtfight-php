# TASKS — Nummerierte Arbeitspakete

Statuswerte: `TODO` | `IN_PROGRESS` | `IMPLEMENTED` | `TESTED` | `BLOCKED` | `DONE`

## Phase 0 — Analyse & Absicherung
- `AUDIT-001` [DONE] Repository-, API-, Rollen- und Tabellen-Audit (`docs/system-audit.md`, `docs/database-overview.md`, `docs/permissions-matrix.md`)
- `AUDIT-002` [DONE] Feature-Inventar & Zielarchitektur (`docs/feature-inventory.md`, `docs/current-architecture.md`, `docs/target-architecture.md`)
- `AUDIT-003` [DONE] Sicherheits-Härtung (Invite-Codes 8-stellig, Rate-Limit, Security-Header, fail-closed `CHECKIN_SECRET`, Dashboard XSS-Escaping) — Commit `65fdb2e`
- `AUDIT-004` [DONE] Live-Shop-Snapshot (`backup/live-shop-20261229`) + Merge mit `origin/main` + Fix `$dockJson` + Fix duplicate `sessionFormMode` — Commits `5bdeb6b`, `b56c100`, `dde58be`
- `AUDIT-005` [DONE] `admin.html` Modularisierung (`6.385 → 1.402 Zeilen`, 7 Module unter `/assets/`) — Commits `cb7ef5a`, `8073a1e`, `118970a`, `f57f5f0`

## Phase 1 — Informationsarchitektur, Navigation & Dashboard
- `NAV-001` [TESTED] Server-Routen für `/admin/dashboard`, `/admin/members`, `/admin/training`, `/admin/team`, `/admin/finance`, `/admin/shop`, `/admin/tournaments`, `/admin/communication`, `/admin/analytics`, `/admin/settings` (kompatibel zu `/admin`, `/admin/checkin`, `/admin/mitglieder`) · Abhängig von: `AUDIT-002`
- `NAV-002` [IMPLEMENTED] Einklappbare Desktop-Sidebar (`assets/admin-shell.js`, 5 Gruppen, `localStorage`-Persistenz) + URL-Sync (`pushState`/`popstate`) + Mobile-Dock-Integration unter Erhalt gespeicherter `adminDock`-Settings · Abhängig von: `NAV-001`
- `DASH-001` [IMPLEMENTED] Echtes Club-Dashboard als Startbereich (`/admin/dashboard`, `#tab-panel-dashboard`) mit klickbaren KPI-/Status-Kacheln, heutigem Trainingsplan & offenen Aufgaben/Prüfungen (0 Demo-Werte!) · Abhängig von: `NAV-001`, `NAV-002`
- `NAV-003` [IMPLEMENTED] Berechtigungsabhängige globale Suche im Club-Panel (`/` Shortcut, Mitglieder/Trainings/Artikel aus Live-Caches) · Abhängig von: `NAV-002`

## Phase 2 — Entkopplung & Sicherheit
- `SEC-001` [TESTED] Rate-Limit auf `POST /api/shop/orders` (10/10 Min.) und `POST /api/shop/coupon/check` (20/5 Min.) ergänzt
- `PERM-001` [TODO] Granulares Permission-Mapping (`lib/permissions.php`) mit 100%-Kompatibilität zu bestehenden Rollen
- `MEM-001` [TODO] Digitale Mitgliederakte (Modal/Drawer mit Tabs: Übersicht, Mitgliedschaft, Training, Finanzen [owner-only], Wettkämpfe)

## Phase 3–6 (Grobplanung)
- `TRAIN-001` [TODO] Training & Check-in Weiterentwicklung (Tages-/Monatsansicht, Filter)
- `TEAM-001` [TODO] Team & Trainer als eigenen Navigationsbereich trennen
- `FIN-001` [TODO] Finanzen als eigenen Bereich aus Mitgliederverwaltung trennen
- `SHOP-001` [TODO] Shop-Lager/Bestellstatus mit Finanzen abgleichen
- `TOUR-001` [TODO] Turnierergebnisse in digitale Mitgliederakte einbinden
- `COM-001` [TODO] Blog → Kommunikation erweitern (Vorlagen, Ankündigungen)
- `STAT-001` [TODO] Statistiken & Inaktivitäts-Hinweise (echte Daten, Zeitraumfilter)
- `TRIAL-001` [TODO] Probetraining-Verwaltung (additive Migration erforderlich)
- `FAMILY-001` [TODO] Eltern-/Familien-Zuordnung (additive Migration erforderlich)
- `GRAD-001` [TODO] Konfigurierbares Graduierungssystem (additive Migration erforderlich)
- `TASK-001` [TODO] Modulübergreifende Aufgabenverwaltung (additive Migration erforderlich)
- `QA-001` [TODO] Automatisierte Testsuite + Responsive-QA (320–1920 px)
