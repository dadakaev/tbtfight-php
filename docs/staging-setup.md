# Staging Setup (für echte Auth-/RLS-E2E-Tests)

Für vollständige authentifizierte E2E-Tests (nicht nur UI-Fixtures) wird empfohlen:
1. Separates Supabase-Testprojekt (oder lokaler Docker-Stack `tbt-db`/`tbt-auth`/`tbt-rest` mit **eigenem** Schema & **leerer** Seed-DB).
2. 4 synthetische Testkonten anlegen (`owner`, `developer`, `trainer`, `member`).
3. Separater PHP-Container auf Staging-Subdomain / lokalem Port mit eigenen `.env`-Secrets (nie Produktiv-Keys!).
4. Playwright-Tests aus `/opt/agent-templates/ms-playwright` gegen die Staging-URL ausführen.
