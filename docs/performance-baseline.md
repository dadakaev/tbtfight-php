# Performance Baseline (`feat/club-platform-v2`)

Stand: 2026-12-29 · Messbasis: Statische Dateigrößen- & Request-Analyse (isolierte Laufzeit-Timings gegen echte Staging-DB folgen sobald verfügbar).

## Dateigrößen-Vergleich (Vorher `f57f5f0` Vor-Modularisierung → Jetzt `feat/club-platform-v2`)
- `admin.html`: **347 KB (6.385 Zeilen)** → **~94 KB (1.455 Zeilen)** (**−73 % HTML-Größe**)
- Ausgelagerte Admin-Module (einzeln browser-cachbar):
  - `assets/admin-checkin.js`: 69,9 KB
  - `assets/admin-members.js`: ~60 KB
  - `assets/admin-settings.js`: ~32 KB
  - `assets/admin-team.js`: ~16 KB
  - `assets/admin-turnier.js`: 44,1 KB
  - `assets/admin-finance.js`: ~4 KB
  - `assets/admin-member-profile.js`: ~12,6 KB
  - `assets/admin-blog.js`: 14,3 KB
  - `assets/admin-dock.js`: ~18 KB
  - `assets/admin-shell.js`: ~19 KB
  - `assets/shop-admin.js`: 33,4 KB

## Bekannte Performance-Hebel für spätere Phasen
- `GET /api/admin/search`: begrenzt auf max. 5 Treffer/Gruppe, 280 ms Client-Debounce, Rate-Limit 60/Min. — aktuell scannt `class_sessions` noch die letzten 40 Zeilen in PHP (bei > 1.000 Sessions auf DB-Index/RPC umstellen).
- `admin-checkin.js`: lädt initial bis zu 800 `class_sessions` (`limit=800`) — in Phase 6 auf datumsgefilterte Wochen-/Monatsfenster reduzieren.
- Alle 11 Admin-JS-Module laden aktuell noch beim Start von `/admin` — ab Phase 6 optionales Lazy-Loading seltener Module (`admin-turnier.js`, `admin-blog.js`, `admin-settings.js`).
