# Test Environment Matrix (`TEST-001`)

| Testkategorie | Umgebung | Status | Hinweis |
|---|---|---|---|
| Unit & Permission Matrix (`tests/run_tests.php`) | Isolierter `tbt-php:latest`-Container | **PASS (`41/41`)** | Keine DB nötig |
| Rate-Limit Tests (`SEC-001`) | Isolierter PHP-CLI-Test | **PASS** | `shop_order` (10/200, 2/429), `shop_coupon` (20/200, 2/429), Reset `0` |
| UI-Browser-Tests & Screenshots (`UX-001`) | Real Chromium + `tests/fixture_server.php` | **PASS** | Desktop `1440×900`, Mobile `390×844`, 9/9 Viewports `0` Overflow |
| Backend-Integration / Supabase Auth & RLS E2E | Separate Staging-Supabase-DB | **OPEN / BLOCKED** | Simulierte Fixtures ersetzen keine echten Auth-/DB-Tests |

> **Wichtig:** `tests/fixture_server.php` läuft ausschließlich isoliert auf `127.0.0.1:18089` und wird niemals im Produktionscontainer gestartet oder eingebunden.
