# Phase 1 Requirements Matrix

| ID | Anforderung | Status | Betroffene Dateien | Teststatus | Abweichung | Erforderliche Maßnahme |
|---|---|---|---|---|---|---|
| `NAV-001` | 10 Zielrouten `/admin/*` + Erhalt Legacy-URLs | DONE | `index.php`, `assets/admin-shell.js` | TESTED (unit route check `41/41`) | Keine | Live-Probe nach Release-Go |
| `NAV-002` | Einklappbare Desktop-Sidebar (5 Gruppen, `localStorage`) + URL-Sync | IMPLEMENTED | `assets/admin-shell.js`, `assets/styles.css`, `admin.html` | SYNTAX/SCOPE PASS; E2E OPEN | Authentifizierter Browser-Test offen | Test mit isolierter Staging-DB |
| `NAV-002b` | Mobile Bottom-Dock Default (`Übersicht`, `Mitglieder`, **`Check-in`**, `Training`, `Mehr`) + Erhalt Custom-Config | TESTED | `lib/theme.php`, `assets/admin-dock.js`, `assets/styles.css` | TESTED (`tbt_resolve_admin_dock` PASS) | Keine | Visuelle Mobile-Prüfung auf Staging |
| `DASH-001` | Echt-Daten-Dashboard (`/admin/dashboard`) mit klickbaren KPIs, Heute-Plan, Aufgaben | IMPLEMENTED | `admin.html`, `assets/admin-shell.js` | SYNTAX PASS; E2E OPEN | Neue KPIs (Vormonatsvergleich, auslaufende Verträge, Probetrainings) noch ohne Backend-Endpunkt | In `docs/dashboard-kpi-definitions.md` dokumentiert |
| `NAV-003` | Serverseitige, berechtigungsabhängige globale Suche (`/api/admin/search`) mit Debounce & Tastaturnavigation | IMPLEMENTED | `index.php`, `assets/admin-shell.js`, `assets/styles.css` | `php -l` + `node --check` PASS; E2E OPEN | RU-Übersetzung einiger Labels folgt | i18n-Pass in Phase 3 |
| `SEC-001` | Rate-Limit auf `POST /api/shop/orders` & `POST /api/shop/coupon/check` | TESTED | `index.php` | TESTED (`SHOP_ORDER_RL` & `SHOP_COUPON_RL` PASS) | Dateibasiertes RL nur für Single-Instance-Hosting geeignet | Bei Multi-Node auf Redis/Postgres umstellen |
| `PERM-001` | Granulares Berechtigungssystem (`lib/permissions.php`) | TESTED | `lib/permissions.php`, `index.php`, `tests/run_tests.php` | TESTED (`41/41` PASS) | Migration bestehender Endpoints auf `require_permission()` noch schrittweise | In Phase 2b fortführen |
| `MEM-001` | Zentrale digitale Mitgliederakte (8 Tabs, owner-only Finanzen) | IMPLEMENTED | `assets/admin-member-profile.js`, `assets/admin-members.js`, `assets/styles.css` | SYNTAX/SCOPE PASS; E2E OPEN | Tabs `Entwicklung` (Graduierung), `Wettkämpfe`, `Dokumente` zeigen ehrlichen Leerzustand | Additive DB-Migrationen erst nach Freigabe |
| `FIN-001` | Finanzverwaltung aus `admin-members.js` extrahiert | IMPLEMENTED | `assets/admin-finance.js`, `assets/admin-members.js` | SYNTAX/SCOPE PASS | Keine | E2E auf Staging |
| `TEAM-001` | Trainerverwaltung aus `admin-settings.js` extrahiert | IMPLEMENTED | `assets/admin-team.js`, `assets/admin-settings.js` | SYNTAX/SCOPE PASS | Keine | E2E auf Staging |
