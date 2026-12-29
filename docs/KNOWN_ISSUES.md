# KNOWN_ISSUES

1. **Öffentliche Shop-Endpunkte ohne Rate-Limit** (`POST /api/shop/orders`, `POST /api/shop/coupon/check`) — geplant in `SEC-001`.
2. **Backend-Monolith `index.php` (4.748 Zeilen)** — schrittweise Auslagerung in Phase 2.
3. **Grobes Rollenmodell** (`member` / `staff` / `owner`) — granulare Permissions geplant in `PERM-001`.
4. **Ungetrackte Backup-Dateien im Live-Ordner** (`assets/styles.css.bak-apple`, `index.html.bak-apple`) — absichtlich nicht in Git aufgenommen; vor Aufräumen manuell prüfen.
5. **Kein automatisiertes E2E-/Integration-Test-Harness** im Repo — geplant in `QA-001`.
6. **README.md veraltet** — beschreibt nur das initiale MVP.
7. **Shop- & Turnier-Cross-Linking zur Mitgliederakte** sowie **Probetraining / Familie / Graduierung / Aufgaben** benötigen additive Supabase-Migrationen (erst nach isolierter Prüfung & Freigabe).
