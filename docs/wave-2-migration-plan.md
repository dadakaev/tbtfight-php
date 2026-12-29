# Welle 2 Berechtigungsmigration — Entscheidungsvorlage

Stand: 2026-12-29 · Branch: `feat/club-platform-v2` · Quelle: `index.php` (**86 Endpunkte gesamt**)

- **Bereits auf `require_permission()` (Welle 1):** **11**
- **Noch auf Legacy-Guards (`require_owner()` + `require_staff()`):** **54** (`3` owner, `51` staff)
- **Auth-only (eigener Datensatz):** `5` · **Öffentlich:** `16`

## Empfohlenes erstes Migrationspaket (**Welle 2 — Batch A, nur lesend / niedriges Risiko**)
- `GET /api/admin/overview` → `require_permission('members.read')` (Finanzfelder bleiben serverseitig an `isOwner` gebunden)
- `GET /api/admin/sessions` → `require_permission('training.read')`
- `GET /api/admin/sessions/{id}/attendees` → `require_permission('attendance.read')`
- `GET /api/admin/mats` → `require_permission('training.read')`
- `GET /api/admin/tournaments` → `require_permission('tournaments.read')`
- `GET /api/admin/blog` → `require_permission('communication.read')`

**Rücknahmeplan:** 1-Commit-Revert der 6 `require_permission()`-Zeilen zurück auf `require_staff()` (keine DB-/Schemaänderung nötig).

## Vollständige Liste aller verbleibenden Legacy-Routen

| Methode | Route | Fachbereich | Aktueller Guard | Art | Risiko |
|---|---|---|---|---|---|
| `POST` | `/api/admin/members/([0-9a-fA-F-]+)/invite` | Admin/Übersicht | `require_owner()` | WRITE | Hoch |
| `POST` | `/api/admin/subscriptions` | Admin/Übersicht | `require_owner()` | WRITE | Hoch |
| `DELETE` | `/api/admin/shop/products/([0-9a-fA-F-]+)` | Shop | `require_owner()` | WRITE | Hoch |
| `GET` | `/api/admin/overview` | Admin/Übersicht | `require_staff()` | READ | Niedrig (Batch A) |
| `GET` | `/api/admin/blog` | Kommunikation/Blog | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/blog` | Kommunikation/Blog | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/blog/([0-9a-fA-F-]+)` | Kommunikation/Blog | `require_staff()` | WRITE | Mittel |
| `PATCH` | `/api/admin/blog/([0-9a-fA-F-]+)` | Kommunikation/Blog | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/shop/categories` | Shop | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/shop/coupons` | Shop | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/shop/coupons/([0-9a-fA-F-]+)` | Shop | `require_staff()` | WRITE | Mittel |
| `PATCH` | `/api/admin/shop/coupons/([0-9a-fA-F-]+)` | Shop | `require_staff()` | WRITE | Mittel |
| `PATCH` | `/api/admin/shop/orders/([0-9a-fA-F-]+)` | Shop | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/shop/overview` | Shop | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/shop/products` | Shop | `require_staff()` | WRITE | Mittel |
| `PATCH` | `/api/admin/shop/products/([0-9a-fA-F-]+)` | Shop | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/shop/products/([0-9a-fA-F-]+)/variants` | Shop | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/shop/upload` | Shop | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/shop/variants/([0-9a-fA-F-]+)` | Shop | `require_staff()` | WRITE | Mittel |
| `PATCH` | `/api/admin/shop/variants/([0-9a-fA-F-]+)` | Shop | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/programs` | Team & Angebote | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/programs` | Team & Angebote | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/trainers` | Team & Angebote | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/trainers` | Team & Angebote | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/upload` | Team & Angebote | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/attendances/([0-9a-fA-F-]+)/checkout` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/attendances/([0-9a-fA-F-]+)/points` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/attendances/([0-9a-fA-F-]+)/status` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/mats` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/sessions` | Training & Check-in | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/sessions` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/sessions/([0-9a-fA-F-]+)` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `PATCH` | `/api/admin/sessions/([0-9a-fA-F-]+)` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/sessions/([0-9a-fA-F-]+)/attendees` | Training & Check-in | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/cancel` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/checkin` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/checkout-all` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/confirm-all` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/mat` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/sessions/([0-9a-fA-F-]+)/note` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/qr` | Training & Check-in | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/staff/cash-payment` | Training & Check-in | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/tournament-divisions/([0-9a-fA-F-]+)` | Turniere | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/tournament-matches/([0-9a-fA-F-]+)` | Turniere | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/tournament-matches/([0-9a-fA-F-]+)/move` | Turniere | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/tournament-matches/([0-9a-fA-F-]+)/result` | Turniere | `require_staff()` | WRITE | Mittel |
| `DELETE` | `/api/admin/tournament-registrations/([0-9a-fA-F-]+)` | Turniere | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/tournament-registrations/([0-9a-fA-F-]+)/weigh-in` | Turniere | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/tournaments` | Turniere | `require_staff()` | READ | Niedrig (Batch A) |
| `POST` | `/api/admin/tournaments` | Turniere | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/tournaments/([0-9a-fA-F-]+)/divisions` | Turniere | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/tournaments/([0-9a-fA-F-]+)/matches` | Turniere | `require_staff()` | WRITE | Mittel |
| `POST` | `/api/admin/tournaments/([0-9a-fA-F-]+)/registrations` | Turniere | `require_staff()` | WRITE | Mittel |
| `GET` | `/api/admin/tournaments/([a-zA-Z0-9_-]+)/board` | Turniere | `require_staff()` | READ | Niedrig (Batch A) |

## Schema-Abgleich (`scripts/staging/schema.sql` vs. Produktion)
- **Belegt im Repo/Staging:** `profiles`, `subscriptions`, `member_payments` (inkl. `confirmed_at`), `attendances` (`UNIQUE (session_id, profile_id)`), `class_sessions`, `class_types`, `tournaments`, `tournament_registrations`, `blog_posts`, `shop_*`.
- **Unbekannt (vor Welle-2-Release klären):** Exakter Export der **produktiven RLS-Policies**, Grants und Trigger (`pg_dump --schema-only --no-owner`, **ohne** Daten/Secrets).
