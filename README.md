# TBT Fight Club — PHP 8 MVP

Reine PHP-8-Version (ohne Framework, ohne Composer-Dependencies) gegen die bestehende Supabase-Instanz (`https://tbtfight-api.apps.dadakaev.tech`).

## Voraussetzungen
- PHP **8.1+** mit aktivierter **`curl`**-Erweiterung
- Apache (`mod_rewrite` + `.htaccess`), Nginx (`try_files`) oder lokaler PHP-Dev-Server

## Installation & Start

1. `.env` anlegen:
   ```bash
   cp .env.example .env
   ```
   und `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` sowie `CHECKIN_SECRET` eintragen.  
   *(Wenn `tbt-php/` direkt in diesem Repo liegt, werden fehlende Werte automatisch als Fallback aus `../.env.local` geladen.)*

2. Lokal starten:
   ```bash
   cd tbt-php
   php -S 0.0.0.0:8080 router.php
   ```

3. Nginx-Beispiel:
   ```nginx
   location ~ /\.(?!well-known) { deny all; }
   location ~ ^/(config\.php|lib/) { deny all; }
   location / {
       try_files $uri /index.php?$query_string;
   }
   ```

## Seiten-Routen
| Route | Funktion |
|---|---|
| `/` | Öffentliche TBT-Landingpage & Team-Shop |
| `/login` | Login mit **Passwort**, **Einladungscode** oder Registrierung |
| `/beitreten` | Direktseite für Einmal-Codes (inkl. Auto-Submit via `?c=TBT-XXXX`) |
| `/admin` & `/admin/mitglieder` | Owner/Trainer-Panel: **Mitglied anlegen**, Einmal-Codes, Sessions & Live-QR-Check-In |
| `/dashboard` | Mitglieder-Kabinett & Anwesenheitsstatistik |
| `/scan` | QR-Check-In-Zielseite |

## API-Endpunkte
- `GET  /api/health` — Health-Check
- `GET  /api/config` — Öffentliche Client-Konfiguration
- `POST /api/signup` — Selbst-Registrierung (E-Mail + Passwort)
- `POST /api/invite/claim` — **Einmal-Einladungscode** einlösen (setzt `invite_code` atomar auf `NULL`; bei Fehler automatischer Rollback)
- `GET  /api/me` — Eigenes Profil & Trainingsstatistik
- `POST /api/checkin` — QR-Check-In (2-Minuten-HMAC-Token)
- `GET  /api/qr?sessionId=...` — Rotierender QR-Code für Staff
- `GET  /api/admin/overview` — Sessions, Mitglieder & Check-In-Übersicht (Staff; `invite_code` nur für `owner`/`developer`)
- `POST /api/admin/members` — Neues Mitglied mit Einmal-Code anlegen (nur `owner`/`developer`, inkl. Rollback bei DB-Fehler)
- `POST /api/admin/members/{id}/invite` — Neuen Einmal-Code generieren (nur `owner`/`developer`)
- `POST /api/admin/sessions` — Neue Trainingseinheit anlegen (Staff)
