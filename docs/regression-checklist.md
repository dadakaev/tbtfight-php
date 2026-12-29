# Regression Checklist

Vor jedem Release / Merge auf `main` prüfen:
- [ ] `php -l` fehlerfrei auf `config.php`, `index.php`, `router.php`, `lib/*.php`
- [ ] `node --check` fehlerfrei auf allen `assets/*.js` + allen Inline-`<script>`-Blöcken in `*.html`
- [ ] Kombinierter Global-Scope-Check (`admin.html` + `admin-*.js`) ohne doppelte Deklarationen
- [ ] `/api/health` → HTTP `200`, Security-Header gesetzt (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`)
- [ ] Alle Seitenrouten erreichbar: `/`, `/login`, `/beitreten`, `/dashboard`, `/scan`, `/blog`, `/turnier`, `/turnier/anmeldung`, `/admin`, `/admin/checkin`, `/admin/mitglieder` + neue `/admin/*`-Routen
- [ ] Keine PHP-Warnungen/Notices (`Warning:`, `Notice:`, `Fatal error:`, `Undefined variable`) im HTML
- [ ] Owner sieht Finanzen/Mitglied-Anlage; Trainer/Coach erhält `403` auf `/api/admin/payments*` und `/api/admin/members` POST/PATCH
- [ ] QR-Check-in mit abgelaufenem Token wird abgewiesen; ohne `CHECKIN_SECRET` fail-closed
- [ ] Einladungscode ist 8-stellig, atomar einlösbar und rate-limited (`429`)
- [ ] DE/RU-Sprachumschaltung funktioniert auf Startseite, Login, Dashboard, Turnier, Blog
- [ ] Bestehende `adminDock`-Konfiguration bleibt gespeichert und ladbar
- [ ] Öffentliche Seiten enthalten keine internen Notizen/Finanzdaten/Admin-Tokens
