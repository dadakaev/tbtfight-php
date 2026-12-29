# System Audit — TBT Fight Club (`/opt/tbtfight/php`)

Datum: 2026-12-29 · Branch: `feat/club-platform-v2` (Basis: `main` @ `f57f5f0`)

## 1. Repository-Kennzahlen (Ist-Zustand)
- **Backend:** Reines PHP 8.3 (Apache-Container, Port 80, kein Framework, keine Composer-Dependencies).
  - `index.php`: 4.748 Zeilen (Router + **84 API-Endpunkte**)
  - `lib/`: 8 Module (`checkin.php`, `programs.php`, `sheets.php`, `shop.php`, `supabase.php`, `theme.php`, `tournament.php`, `trainers.php`)
  - `config.php`: 63 Zeilen (ENV-Loader, keine hardcoded Secrets mehr für `CHECKIN_SECRET`)
- **Datenbank/Auth:** Self-hosted Supabase (`tbtfight-api.apps.dadakaev.tech`), **21 Tabellen + 2 RPCs** via PostgREST/Service-Role.
- **Frontend:** 10 HTML-Seiten (`admin.html` 1.402 Z. nach Modularisierung), 12 JS-Dateien unter `assets/`, 3 CSS-Dateien (`styles.css`, `vintage.css`, `mobile-modern.css`), PWA (`manifest.json`, `sw.js`, `pwa-install.js`), DE/RU via `i18n.js`.
- **Tests:** Keine automatisierte Testsuite im Repo vorhanden (bisher `php -l`, `node --check`, Global-Scope-Check und manuelle Live-Checks).

## 2. Identifizierte Stärken
- Alle `/api/admin/*`- und `/api/staff/*`-Routen besitzen serverseitige Guards (`require_staff()` / `require_owner()`).
- Shop-Modul bereits sehr vollständig (`shop_products`, `shop_variants`, `shop_categories`, `shop_coupons`, `shop_orders`, `shop_order_items`, `shop_product_views`).
- QR-Check-in kryptografisch sauber (`hash_hmac('sha256')`, 2-Min.-Fenster, `hash_equals()`, fail-closed ohne `CHECKIN_SECRET`).
- Invite-Codes 8-stellig (`32⁸`), atomarer `invite_code`-Consume mit Rollback.
- Rate-Limiting (`429`) auf `/api/invite/claim`, `/api/signup`, `/api/tournaments/{id}/apply`.
- HTTP-Security-Header aktiv (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- Club-Panel JS bereits in 7 Module getrennt (`admin-members.js`, `admin-checkin.js`, `admin-settings.js`, `admin-turnier.js`, `admin-blog.js`, `admin-dock.js`, `shop-admin.js`).

## 3. Schwachstellen & Technische Schulden
1. **Backend-Monolith `index.php` (4.748 Z.):** Alle 84 API-Routen liegen in einer Funktion (`handle_api`).
2. **Grobes Rollenmodell:** Nur binär `member` vs `staff` (`owner`, `coach`, `trainer`, `developer`) vs `owner` (`owner`, `developer`). Keine granularen Permissions (`finance.read`, `members.export`, `tournaments.live` etc.), keine Mehrfachrollen pro User.
3. **Flaches URL-/Tab-Routing in `/admin`:** Nur `/admin`, `/admin/checkin`, `/admin/mitglieder` existieren als Server-Routen; die neuen 10 Zielrouten (`/admin/dashboard`, `/admin/members`, `/admin/training`, `/admin/team`, `/admin/finance`, `/admin/shop`, `/admin/tournaments`, `/admin/communication`, `/admin/analytics`, `/admin/settings`) fehlen noch.
4. **Fehlende Desktop-Sidebar & globale Suche:** Aktuell gibt es horizontale Tabs (Desktop) und Bottom-Dock (Mobile), keine einklappbare Sidebar, kein Dashboard-Starttab mit drill-down KPIs/Aufgaben.
5. **Öffentliche Shop-Mutationen ohne Rate-Limit:** `POST /api/shop/orders` und `POST /api/shop/coupon/check` haben noch kein `tbt_rate_limit()`.
6. **Kein Rate-Limit auf `POST /api/admin/upload` / Dateigröße-Audit:** `/api/admin/shop/upload` separat prüfen.
7. **Globale JS-Variablen:** Extrahierte `admin-*.js`-Module teilen sich den globalen Window-Scope (bewusst zur risikofreien Entkopplung, mittelfristig Namespace `window.TBTAdmin.*`).
8. **Kein Audit-Log in DB** für kritische Admin-Mutationen (Zahlungsbestätigungen, Rollenänderungen, Löschungen).
9. **Kein automatisiertes Test-Harness** (Unit/Integration/E2E) im Repo.
10. **Fehlende Fachmodule laut Master-Plan:** Probetraining-Verwaltung, Familienverwaltung/Elternkonto, Aufgabenverwaltung, Graduierungssystem, Mahnwesen, Kommunikationszentrum, Statistiken/Inaktivitäts-Erkennung.
11. **README-Drift:** `README.md` beschreibt nur das initiale MVP.
12. **Ungetrackte Backup-Dateien** im Live-Ordner (`assets/styles.css.bak-apple`, `index.html.bak-apple`) — nicht committen.
