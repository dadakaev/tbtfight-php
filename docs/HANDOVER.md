# HANDOVER

Stand: 2026-12-29 · Branch: `feat/club-platform-v2` (Basis: `main` @ `f57f5f0`, Live läuft auf `f57f5f0`)

## Was jede neue Sitzung zuerst lesen sollte
1. `docs/MASTER_PLAN.md`
2. `docs/TASKS.md`
3. `docs/PROGRESS.md`
4. `docs/HANDOVER.md`
5. `docs/KNOWN_ISSUES.md`

## Aktueller Stand
- **Live-Produktion (`tbtfight.apps.dadakaev.tech`):** Läuft stabil auf Commit `f57f5f0` (Security-Fixes + Shop + modularisiertes `/admin` mit 7 JS-Modulen, `admin.html` 1.402 Zeilen).
- **Backup-Branch:** `backup/live-shop-20261229` (`1bf0740`) liegt lokal in `/opt/tbtfight/php`.
- **Phase 0 abgeschlossen:** Alle Audit- und Architektur-Dokumente liegen unter `docs/`.

## Direkt nächste Arbeitspakete (Phase 1)
1. `NAV-001`: Neue `/admin/*`-Routen kompatibel in `index.php` aufnehmen.
2. `NAV-002`: Einklappbare Desktop-Sidebar + URL-Sync (`pushState`/`popstate`) + Mobile-Dock-Abgleich.
3. `DASH-001`: Dashboard-Startansicht (`/admin/dashboard`) mit realen KPIs, heutigem Trainingsplan, Aufgaben/Prüfungen & Schnellaktionen.
4. `NAV-003`: Globale Suche im Club-Panel.
5. `SEC-001`: Rate-Limiting auf `POST /api/shop/orders` und `POST /api/shop/coupon/check`.
