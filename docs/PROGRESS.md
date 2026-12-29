# PROGRESS

Letztes Update: 2026-12-29 · Branch: `feat/club-platform-v2` (Live `main` bleibt auf `f57f5f0` bis Freigabe/Merge)

## Abgeschlossen
- **Phase 0 (`AUDIT-001`..`AUDIT-005`) — DONE**
  - Vollständiger Repository-, API- (84 Endpunkte), Rollen- & Tabellen-Audit (21 Tabellen + 2 RPCs)
  - Security-Härtung live auf `main` (`65fdb2e`)
  - Live-Shop-Snapshot (`1bf0740` auf `backup/live-shop-20261229`) und Merge (`5bdeb6b`)
  - PHP-Notice `$dockJson` behoben (`b56c100`), doppelte `sessionFormMode`-Deklaration behoben (`dde58be`)
  - `admin.html` von **6.385 → 1.402 Zeilen (−78%)** in 7 Module zerlegt (`cb7ef5a`, `8073a1e`, `118970a`, `f57f5f0`)
  - Komplette Doku unter `docs/` angelegt (inkl. `docs/MASTER_PLAN.md`)

## Nächster Schritt
- **Phase 1 starten (`NAV-001`, `NAV-002`, `DASH-001`, `NAV-003`)** auf Branch `feat/club-platform-v2`:
  1. Neue `/admin/*`-Routen kompatibel in `index.php` aufnehmen.
  2. Einklappbare Desktop-Sidebar + URL-Sync + Dashboard-Startbereich (`/admin/dashboard`) mit echten Live-Daten umsetzen.
  3. Globale Suche integrieren.
  4. Tests & Verifikation durchführen, sauber committen (kein eigenmächtiges Live-Deploy!).
