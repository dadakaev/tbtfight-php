# Local Development & Isolated Fixture Testing

## PHP Unit & Regression Suite (keine DB nötig)
```bash
docker run --rm -v /opt/tbtfight/php:/app:ro tbt-php:latest php /app/tests/run_tests.php
```
Ergebnis aktuell: **41 passed, 0 failed**.

## Isolierter Frontend-Fixture-Server (TEST-001 Variante D + TEST-002)
Verwendet ausschließlich synthetische Testdaten (150 Mitglieder, 10 Trainer, 5 Trainingsarten, 3 Matten, 50 Sessions, 12 Zahlungen, 3 Turniere, 20 Produkte, 10 Blogartikel). Keine Verbindung zu Supabase/Produktion!

```bash
docker run --rm -p 127.0.0.1:18089:8089 \
  -v /opt/tbtfight/php:/app:ro tbt-php:latest \
  php -S 0.0.0.0:8089 /app/tests/fixture_server.php
```
Aufruf: `http://127.0.0.1:18089/admin/dashboard`
