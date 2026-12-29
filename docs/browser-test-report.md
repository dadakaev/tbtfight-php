# Browser Test Report

Stand: 2026-12-29 · Branch: `feat/club-platform-v2`

## Ausgeführte Browser-Prüfungen
- Öffentliche Live-Prüfung (Basis-`main` `f57f5f0`): `/admin` leitet nach JS-Fix sauber auf `/login?next=%2Fadmin` weiter; `/`, `/admin`, `/turnier`, `/blog`, `/login`, `/dashboard` → HTTP `200`, keine PHP-Warnungen/Notices.

## Nicht ausgeführt (BLOCKED — Grund)
- **Authentifizierte E2E-Tests (`owner`, `developer`, `trainer`, `member`) auf `feat/club-platform-v2`:** BLOCKED, weil:
  1. Kein Merge / Produktionsdeployment auf Live erlaubt ist (`f57f5f0` bleibt unberührt).
  2. Keine isolierte Test-Supabase-Instanz mit synthetischen Rollen-Accounts existiert.
  3. Produktive Passwörter dürfen nicht im Chat verwendet oder gegen Produktivdaten getestet werden.
- **Responsive Screenshots (320, 360, 390, 412, 768, 1024, 1366, 1440, 1920 px):** BLOCKED für eingeloggte `/admin/*`-Ansichten aus demselben Grund (ohne Auth-Session im isolierten Preview zeigt `/admin/*` nur `/login`).

## Empfohlener Weg zur Freischaltung
- Ein separates lokales/Staging-Supabase-Projekt (oder Docker-Postgres-Seed) mit 4 synthetischen Testkonten anlegen und den Playwright-Runner (`/opt/agent-templates/ms-playwright`) dagegen ausführen.
