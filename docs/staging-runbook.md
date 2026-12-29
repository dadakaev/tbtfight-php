# Local Isolated Staging Runbook (`tbt-club-staging-local`)

Vollständig isolierte lokale Supabase- + PHP-Testumgebung (eigene Container `tbt-stg-*`, eigenes Netz `tbt-staging-local-net`, eigenes Volume `tbt-staging-pgdata`, localhost-only Bindings `127.0.0.1:18080` & `127.0.0.1:18088`). Keine Verbindung zur Produktion!

```bash
cd /opt/tbtfight/php
bash scripts/staging/doctor.sh   # Voraussetzungen & freie Ports prüfen
bash scripts/staging/setup.sh    # Isolierte Config + Zufalls-Secrets (chmod 600)
bash scripts/staging/start.sh    # Stack starten + Schema einspielen (idempotent)
bash scripts/staging/seed.sh     # 5 echte Auth-Konten + synthetischer Testclub
bash scripts/staging/test.sh     # Echte Auth-, Rollen-, PHP- & PostgreSQL-RLS-Tests
bash scripts/staging/status.sh   # Health & Portbindungen prüfen
bash scripts/staging/stop.sh     # Stoppen (Testdaten im Volume bleiben erhalten)
```

- **Secrets:** ausschließlich in `/opt/tbtfight/staging-local/.env` (`chmod 600`, außerhalb des Repos).
- **Test-Passwörter:** ausschließlich in `/opt/tbtfight/staging-local/test-accounts.env` (`chmod 600`).
- **Schema-Hinweis:** `scripts/staging/schema.sql` ist ein **provisorisches Testschema** für die lokale Integration und wird niemals gegen Produktion ausgeführt.
