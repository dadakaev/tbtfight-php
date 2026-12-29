# Permissions Matrix

## Ist-Zustand (Server-seitig in `index.php` + `lib/supabase.php`)
- `PUBLIC`: `/api/health`, `/api/config`, `/api/signup` (RL), `/api/invite/claim` (RL), `/api/blog*`, `/api/programs`, `/api/trainers`, `/api/tournaments*` (RL auf `apply`), `/api/shop/*`
- `require_auth()` (eingeloggt): `/api/auth/log-login`, `/api/me`, `/api/me/payments/{id}/transfer-sent` (IDOR-geschützt), `/api/checkin`, `/api/me/tournaments`
- `require_staff()` (`owner`, `coach`, `trainer`, `developer`): `/api/qr`, `/api/admin/overview` (ohne `invite_code`/Finanzen für non-owner), `/api/staff/cash-payment`, `/api/admin/members/{id}/history`, `/api/admin/sessions*`, `/api/admin/attendances/*`, `/api/admin/mats`, `/api/admin/blog*`, `/api/admin/programs`, `/api/admin/trainers`, `/api/admin/upload`, `/api/admin/tournaments*`, `/api/admin/shop/*` (außer Produkt löschen)
- `require_owner()` (`owner`, `developer`): `/api/admin/payments*`, `/api/admin/subscriptions`, `/api/admin/members` (POST/PATCH/invite), `/api/admin/theme`, `DELETE /api/admin/shop/products/{id}`

## Ziel-Modell (granulare Permissions, Phase 2)
```text
members.read | members.create | members.update | members.archive | members.export
training.read | training.create | training.update | training.cancel
attendance.read | attendance.create | attendance.correct
finance.read | finance.create | finance.confirm | finance.refund | finance.export
tournaments.manage | tournaments.weigh_in | tournaments.results | tournaments.live
shop.manage | shop.orders | shop.inventory
communication.create | communication.publish | communication.send
analytics.read | analytics.finance
settings.manage | users.manage | roles.manage
```
Migrationsprinzip: Bestehende Rollen (`owner`, `developer`, `coach`, `trainer`, `member`) erhalten per Default-Mapping exakt ihre bisherigen Rechte, sodass niemand ausgesperrt wird.
