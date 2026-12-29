# PROGRESS

Letztes Update: 2026-12-29 · Branch: `feat/club-platform-v2` (Live `main` bleibt auf `f57f5f0` bis Freigabe/Merge)

## Abgeschlossen
- **Phase 0 (`AUDIT-001`..`AUDIT-005`) — DONE** (Commit `5b3c310`)
- **Phase 1 (`NAV-001`, `NAV-002`, `NAV-003`, `DASH-001`) + `SEC-001` — IMPLEMENTED / SYNTAX-VERIFIED** auf Branch `feat/club-platform-v2`:
  - `index.php`: 10 neue `/admin/*`-Routen (kompatibel zu `/admin`, `/admin/checkin`, `/admin/mitglieder`) + Rate-Limit auf `/api/shop/orders` und `/api/shop/coupon/check`
  - `assets/admin-shell.js`: einklappbare Desktop-Sidebar (5 Gruppen, `localStorage`), URL-Sync (`pushState`/`popstate`), globale Suche (`/`), Echt-Daten-Dashboard (`#tab-panel-dashboard`)
  - `admin.html` & `assets/styles.css`: Sidebar-/Search-/Dashboard-Struktur (`<div>`-Balance `265/265`, diff `0`)
  - Verifiziert: `php -l index.php`, `node --check` auf allen 8 Admin-JS-Modulen + Inline-Script + kombinierter Global-Scope-Check `PASS`
  - Offen: Authentifizierter Browser-E2E-Check + Merge nach `main` / Live-Deploy (Live läuft unverändert stabil auf `f57f5f0`)

## Nächster Schritt
- `PERM-001` (granulares Permission-Mapping `lib/permissions.php`) & `MEM-001` (digitale Mitgliederakte mit Tabs) auf `feat/club-platform-v2`, oder erst Phase 1 nach Review auf `main` mergen & live prüfen.
