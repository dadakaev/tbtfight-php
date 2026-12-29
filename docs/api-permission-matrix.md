# API Permission Matrix (Ist vs. Ziel)

Stand: 2026-12-29 · Branch: `feat/club-platform-v2` · Quelle: `index.php` (**85 Endpunkte**)

Hinweis zu Supabase/RLS: Alle Backend-Zugriffe aus `index.php` laufen über `SupabaseClient::request()` mit Service-Role-Key; die Zugriffskontrolle wird serverseitig in PHP vor jeder Abfrage durchgesetzt. Öffentliche Anon-Zugriffe sind auf Auth-Endpunkte beschränkt.

| Methode | Route | Aktueller Guard | Ziel-Permission (`lib/permissions.php`) | Datensatzumfang | Migrationsstatus |
|---|---|---|---|---|---|
| `ANY` | `/api/health` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/config` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `POST` | `/api/signup` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `POST` | `/api/auth/log-login` | `require_auth()` | `— (eigener Login)` | require_auth() | GUARDED (legacy helper) |
| `POST` | `/api/invite/claim` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/admin/search` | `require_staff()` | `members.read (server-gefiltert)` | staff | GUARDED (legacy helper) |
| `GET` | `/api/me` | `require_auth()` | `— (eigener Datensatz)` | require_auth() | GUARDED (legacy helper) |
| `POST` | `/api/me/payments/([0-9a-fA-F-]+)/transfer-sent` | `require_auth()` | `— (eigener Datensatz)` | require_auth() | GUARDED (legacy helper) |
| `POST` | `/api/checkin` | `require_auth()` | `— (eigener Check-In)` | require_auth() | GUARDED (legacy helper) |
| `GET` | `/api/qr` | `require_staff()` | `training.read` | staff | GUARDED (legacy helper) |
| `GET` | `/api/admin/overview` | `require_staff()` | `members.read + training.read (Finanzen nur owner)` | staff | GUARDED (legacy helper) |
| `GET` | `/api/admin/payments` | `require_owner()` | `finance.read` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/payments` | `require_owner()` | `finance.create` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/payments/([0-9a-fA-F-]+)/confirm` | `require_owner()` | `finance.confirm` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/payments/([0-9a-fA-F-]+)/reject` | `require_owner()` | `finance.confirm` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/subscriptions` | `require_owner()` | `finance.create` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/staff/cash-payment` | `require_staff()` | `attendance.create / finance.create` | staff (bar) | GUARDED (legacy helper) |
| `POST` | `/api/admin/members` | `require_owner()` | `members.create` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/members/([0-9a-fA-F-]+)/invite` | `require_owner()` | `members.create` | owner/dev | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/members/([0-9a-fA-F-]+)` | `require_owner()` | `members.update` | owner/dev | GUARDED (legacy helper) |
| `GET` | `/api/admin/members/([0-9a-fA-F-]+)/history` | `require_staff()` | `attendance.read` | staff | GUARDED (legacy helper) |
| `GET` | `/api/admin/sessions` | `require_staff()` | `training.read` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/cancel` | `require_staff()` | `training.cancel` | staff | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/sessions/([0-9a-fA-F-]+)` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/sessions/([0-9a-fA-F-]+)` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `GET` | `/api/admin/sessions/([0-9a-fA-F-]+)/attendees` | `require_staff()` | `training.read` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/note` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/confirm-all` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/mats` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/mat` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/checkin` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/attendances/([0-9a-fA-F-]+)/checkout` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/checkout-all` | `require_staff()` | `training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/attendances/([0-9a-fA-F-]+)/status` | `require_staff()` | `attendance.correct` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/attendances/([0-9a-fA-F-]+)/points` | `require_staff()` | `attendance.correct` | staff | GUARDED (legacy helper) |
| `GET` | `/api/blog` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/blog/([a-zA-Z0-9_-]+)` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/admin/blog` | `require_staff()` | `communication.publish` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/blog` | `require_staff()` | `communication.create` | staff | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/blog/([0-9a-fA-F-]+)` | `require_staff()` | `communication.publish` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/blog/([0-9a-fA-F-]+)` | `require_staff()` | `communication.publish` | staff | GUARDED (legacy helper) |
| `GET` | `/api/admin/theme` | `require_owner()` | `settings.manage` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/theme` | `require_owner()` | `settings.manage` | owner/dev | GUARDED (legacy helper) |
| `GET` | `/api/programs` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/admin/programs` | `require_staff()` | `settings.manage / training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/programs` | `require_staff()` | `settings.manage / training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/upload` | `require_staff()` | `settings.manage / training.update` | staff | GUARDED (legacy helper) |
| `GET` | `/api/trainers` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/admin/trainers` | `require_staff()` | `settings.manage / training.update` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/trainers` | `require_staff()` | `settings.manage / training.update` | staff | GUARDED (legacy helper) |
| `GET` | `/api/tournaments` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/tournaments/live` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/tournaments/([a-zA-Z0-9_-]+)` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `POST` | `/api/tournaments/([a-zA-Z0-9_-]+)/apply` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/me/tournaments` | `require_auth()` | `— (eigener Datensatz)` | require_auth() | GUARDED (legacy helper) |
| `GET` | `/api/admin/tournaments` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournaments` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `GET` | `/api/admin/tournaments/([a-zA-Z0-9_-]+)/board` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournaments/([0-9a-fA-F-]+)/registrations` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournament-registrations/([0-9a-fA-F-]+)/weigh-in` | `require_staff()` | `tournaments.weigh_in` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/tournament-registrations/([0-9a-fA-F-]+)` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournaments/([0-9a-fA-F-]+)/divisions` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/tournament-divisions/([0-9a-fA-F-]+)` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournaments/([0-9a-fA-F-]+)/matches` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournament-matches/([0-9a-fA-F-]+)/move` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/tournament-matches/([0-9a-fA-F-]+)/result` | `require_staff()` | `tournaments.results` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/tournament-matches/([0-9a-fA-F-]+)` | `require_staff()` | `tournaments.manage` | staff | GUARDED (legacy helper) |
| `GET` | `/api/shop/products` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `POST` | `/api/shop/products/([a-zA-Z0-9_-]+)/view` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `POST` | `/api/shop/coupon/check` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `POST` | `/api/shop/orders` | `PUBLIC` | `— (öffentlich)` | PUBLIC | PUBLIC |
| `GET` | `/api/admin/shop/overview` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/shop/upload` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/shop/products` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/shop/products/([0-9a-fA-F-]+)` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/shop/products/([0-9a-fA-F-]+)` | `require_owner()` | `shop.manage` | owner/dev | GUARDED (legacy helper) |
| `POST` | `/api/admin/shop/products/([0-9a-fA-F-]+)/variants` | `require_staff()` | `shop.inventory` | staff | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/shop/variants/([0-9a-fA-F-]+)` | `require_staff()` | `shop.inventory` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/shop/variants/([0-9a-fA-F-]+)` | `require_staff()` | `shop.inventory` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/shop/categories` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `POST` | `/api/admin/shop/coupons` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/shop/coupons/([0-9a-fA-F-]+)` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `DELETE` | `/api/admin/shop/coupons/([0-9a-fA-F-]+)` | `require_staff()` | `shop.manage` | staff | GUARDED (legacy helper) |
| `PATCH` | `/api/admin/shop/orders/([0-9a-fA-F-]+)` | `require_staff()` | `shop.orders` | staff | GUARDED (legacy helper) |
