# Phase 2.6 — Design Preview, Status & Technical Audit

Stand: 2026-12-29 · Branch: `feat/club-platform-v2` · Live `main`: unverändert `f57f5f0`

## 1. Interaktive Designvorschau (`docs/preview/club-panel-v2.html`)
- Erhält die TBT-Fight-Club-Markenidentität (`#F1E8D6`, `#1B1916`, `#B41F1A`, `#9A7424`, `Oswald` + `Inter`).
- Reduziert Rahmen/Schatten/vertikale Abstände, entfernt abgeschnittene Mobile-Quick-Actions (`2×2` Grid auf `390×844`), ersetzt das Mitgliederakten-Modal durch eine **eigenständige Detailseite** (`/admin/members/{id}` mit 8 Tabs & Zurück-Link), ergänzt **Statistiken** in der Navigation und enthält einen **DE/RU-Umschalter**.
- Verifiziert in Chromium: `OVERFLOW_1440_DASH=False`, `OVERFLOW_390_DASH_DE=False`, `OVERFLOW_390_DASH_RU=False`, `OVERFLOW_390_PROFILE=False`.
- Screenshots: `docs/preview/v2-desktop-dashboard.png`, `v2-desktop-profile.png`, `v2-desktop-finance.png`, `v2-mobile-dashboard-de.png`, `v2-mobile-dashboard-ru.png`, `v2-mobile-profile.png`.

## 2. Tatsächlicher Stand der Kernmodule
- **`TRAIN-001` (`assets/admin-checkin.js`):** Vollständig aus `admin.html` extrahiert (1.484 Z.), **noch nicht** in Sub-Module (Kalender/QR/Serien/Matten) unterteilt; lädt initial bis zu 800 `class_sessions`.
- **`FIN-002` (`assets/admin-finance.js`):** `loadPayments()` + `new-payment-form` extrahiert (89 Z.); Barzahlungs-/Tarif-Schnellaktionen liegen noch in `admin-members.js` (`openCashPanel` / `openTariffPanel`).
- **`SET-001` (`assets/admin-settings.js`):** Theme & Programme sauber getrennt von `admin-team.js` (281 Z.) und `admin-dock.js` (317 Z.); 3 aktive Subtabs (`site`, `angebot`, `saal`), keine leeren Platzhalter-Kategorien.
- **`PERM-002`:** 10/10 Welle-1-Endpunkte auf `require_permission()`; `GET /api/admin/permissions` read-only verfügbar. Welle 2 (`54` Staff/Owner-Routen) folgt nach echtem Staging-Auth-Test.
- **`I18N-001`:** `assets/admin-core.js` erweitert um dynamische `status.*`- und `role.*`-Werte + `nav.analytics` (**39 DE = 39 RU Keys, 0 fehlend**).

## 3. Statischer Bundle-Vergleich (`f57f5f0` vs `feat/club-platform-v2`)
- `admin.html`: `94.013 B` (`1.402 Z.`) → `97.300 B` (`1.461 Z.`) (nach Phase-0-Modularisierung; vor Phase 0 waren es `347.250 B / 6.385 Z.`).
- Gesamtes JS unter `assets/` (`feat/club-platform-v2`): `408,9 KB` (17 Dateien, davon 12 Admin-Module).
- Gesamtes CSS unter `assets/`: `178,0 KB` (3 Dateien).
- Fixture-Messung `1440×900` (150 synthetische Mitglieder): `domContentLoaded 324 ms`, `load 655 ms`, `11` API-Calls.
- Hinweis: Vor-vs-Nach-Laufzeitmessung gegen **echte DB** erfordert die vorbereitete Staging-Umgebung (`docker-compose.staging.yml`).
