# Phase 1 Acceptance Report (honest status)

Stand: 2026-12-29 · Branch: `feat/club-platform-v2` · Live `main`: unverändert `f57f5f0`

## Gesamturteil
- **Technisch / Code / Unit- & Rate-Limit-Tests:** **PASS** (`41/41` PHP-Tests, `SHOP_ORDER_RL`/`SHOP_COUPON_RL` PASS, `php -l` auf allen 11 PHP-Dateien, `node --check` auf allen 11 Admin-JS-Modulen + kombiniertem Global-Scope-Check, HTML `<div>`-Balance `265/265`).
- **Vollständige Abnahme von Phase 1 (authenticated Browser-E2E + Screenshots 320–1920 px):** **OFFEN / BLOCKED**, da keine isolierte Test-Supabase-Instanz mit synthetischen Rollen-Accounts (`owner`, `developer`, `trainer`, `member`) existiert und laut Arbeitsauftrag keine Produktionsdaten angefasst werden dürfen.

## Bereits verifiziert
- Alle 10 neuen `/admin/*`-Routen + 3 Legacy-Routen registriert.
- Rate-Limits (`429`) auf `POST /api/shop/orders`, `POST /api/shop/coupon/check`, `POST /api/invite/claim`, `POST /api/signup`, `GET /api/admin/search`.
- Master-Plan-Default-Dock (`['dashboard','members','checkin','training']` + `Mehr`) ohne Überschreiben gespeicherter User-Konfigurationen.
- `lib/permissions.php` inkl. Multi-Role-Support & 100 %-Kompatibilität zu bestehenden Rollen.
- Server-Suchendpunkt `GET /api/admin/search` (7 Datenquellen, max. 5 Treffer/Gruppe, Debounce + Keyboard-Nav im Client).

## Vor Produktionsfreigabe zwingend erforderlich
1. Isolierte Staging-Instanz (separate Test-Supabase-DB + synthetische Testkonten) bereitstellen.
2. Authentifizierte Playwright-E2E-Läufe für alle Rollen (Owner, Dev, Trainer, Member) durchführen.
3. Visuelle Screenshot-Abnahme über alle 9 Viewports (320–1920 px) in DE und RU.
