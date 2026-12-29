# PROGRESS

Letztes Update: 2026-12-29 · Branch: `feat/club-platform-v2` (Live `main` bleibt auf `f57f5f0` bis Freigabe/Merge)

## Abgeschlossen auf `feat/club-platform-v2`
- **Phase 0 (`AUDIT-001`..`AUDIT-005`) — DONE** (`5b3c310`)
- **Phase 1 (`NAV-001`, `NAV-002`, `NAV-003`, `DASH-001`) + `SEC-001` — IMPLEMENTED / UNIT-TESTED** (`b464e34`, `2e7113d`)
  - 10 neue `/admin/*`-Routen + 3 Legacy-Aliase
  - Einklappbare Desktop-Sidebar (5 Gruppen, `localStorage`), URL-Sync (`pushState`/`popstate`)
  - Master-Plan-Default-Dock (`['dashboard','members','checkin','training']` + `Mehr`, zentrale Check-in-CTA) — bestehende Custom-Docks bleiben erhalten
  - Serverseitige Suche `GET /api/admin/search` (7 Datenquellen, bounded, rate-limited, Debounce + Keyboard-Nav)
  - Echtdaten-Dashboard (`#tab-panel-dashboard`, 0 Demo-Werte)
  - Shop-Rate-Limits (`POST /api/shop/orders`, `POST /api/shop/coupon/check`) real getestet (`429` + Reset `PASS`)
- **Phase 2 (`PERM-001`, `MEM-001`, `FIN-001`, `TEAM-001`) — IMPLEMENTED / SYNTAX-VERIFIED** (`2e7113d`, `2f75e1c`)
  - `lib/permissions.php`: granulares Rollen-/Permission-System inkl. Multi-Role-Support & voller Rückwärtskompatibilität
  - `assets/admin-member-profile.js`: zentrale 8-Tab-Mitgliederakte (owner-only `Finanzen`, echte Historie, ehrliche Leerzustände) + `Akte`-Buttons + Öffnen aus globaler Suche
  - `assets/admin-finance.js` aus `admin-members.js` extrahiert; `assets/admin-team.js` aus `admin-settings.js` extrahiert
  - `tests/run_tests.php`: **41 passed, 0 failed**

## Offen / Blockiert
- Authentifizierte Playwright-E2E-Tests (`owner`, `developer`, `trainer`, `member`) & Screenshots an 9 Viewports (320–1920 px): **BLOCKED** (keine isolierte Staging-Supabase-DB vorhanden).
- Merge nach `main` & Produktionsdeployment: wartet auf ausdrückliche Freigabe.
