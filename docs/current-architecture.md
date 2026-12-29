# Current Architecture — Ist-Zustand

```text
Browser / PWA (DE/RU)
   │
   ▼
Caddy Reverse Proxy (TLS, zstd/gzip)
   │
   ▼
tbtfight-php (PHP 8.3 + Apache, Port 80, Docker Compose /opt/tbtfight/php)
   ├── index.php (4.748 Z.) — Security Headers, Rate Limit, 84 API-Routen, HTML-Server
   ├── config.php (63 Z.)   — .env Loader, Konstanten
   ├── lib/
   │   ├── supabase.php     — PostgREST/Auth/Storage Client, Rollen-Helper
   │   ├── checkin.php      — HMAC-SHA256 QR-Token (2-Min.-Fenster, fail-closed)
   │   ├── sheets.php       — Login-Log & Wiener Zeitfenster
   │   ├── theme.php        — Presets, Farben, adminDock Config, CSS-Inject
   │   ├── programs.php     — Trainingsprogramme (Cache + SSR-HTML)
   │   ├── trainers.php     — Trainer (Cache + SSR-HTML)
   │   ├── tournament.php   — Round-Robin, Punkte, Live-Board, Archiv
   │   └── shop.php         — Shop-Validierung, Preise, Coupon- & Bestell-Logik
   └── assets/
       ├── admin-members.js, admin-checkin.js, admin-settings.js
       ├── admin-turnier.js, admin-blog.js, admin-dock.js, shop-admin.js
       ├── auth.js, blog.js, shop.js, i18n.js, collapsible.js, pwa-install.js
       └── styles.css, vintage.css, mobile-modern.css
   │
   ▼
Self-hosted Supabase (tbtfight-net / tbtfight-api.apps.dadakaev.tech)
   ├── tbt-db (Postgres 15)
   ├── tbt-auth (GoTrue)
   ├── tbt-rest (PostgREST v12)
   ├── tbt-storage (Storage API, Bucket: tbt-media)
   └── tbt-gateway (Nginx)
```

## Routing (`$pageRoutes` in `index.php`)
- `/` → `index.html`
- `/blog`, `/blog/{slug}` → `blog.html`, `blog-post.html`
- `/login`, `/beitreten` → `login.html`, `beitreten.html`
- `/dashboard` → `dashboard.html`
- `/scan` → `scan.html`
- `/admin`, `/admin/checkin`, `/admin/mitglieder` → `admin.html`
- `/turnier`, `/events`, `/turnier/anmeldung` → `turnier.html`, `turnier-anmeldung.html`

## Rollenmodell (aktuell)
- `require_auth()`: jeder eingeloggte User
- `require_staff()`: `owner`, `coach`, `trainer`, `developer`
- `require_owner()`: `owner`, `developer`
