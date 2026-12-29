# Permission Migration Status (`PERM-002`)

Stand: 2026-12-29 · Branch: `feat/club-platform-v2`

- **Gesamtzahl API-Endpunkte:** 85 (`16 PUBLIC`, `5 require_auth()`, `53 require_staff()`, `11 require_owner()`).
- **Zentrale Basis:** `lib/permissions.php` definiert 32 granulare Permissions für `owner`, `developer`, `manager`, `coach`, `trainer`, `reception`, `tournament_organizer`, `referee`, `shop_staff`, `parent`, `member` (inkl. Multi-Role-Support über `roles` Array).
- **Kompatibilitätsgarantie:** `require_permission()` wird **mit exaktem Ist-Rechte-Mapping** eingesetzt — kein bestehender `owner`, `developer`, `coach` oder `trainer` verliert Zugriff.
- **Erste Welle der Endpoint-Migration in Phase 2b:**
  - `GET /api/admin/payments`, `POST /api/admin/payments` → `require_permission('finance.read')` / `require_permission('finance.create')`
  - `POST /api/admin/payments/{id}/confirm|reject` → `require_permission('finance.confirm')`
  - `POST /api/admin/members` → `require_permission('members.create')`
  - `PATCH /api/admin/members/{id}` → `require_permission('members.update')`
  - `GET /api/admin/search` → `require_permission('members.read')`
  - `GET/POST /api/admin/theme` → `require_permission('settings.manage')`
  - `GET /api/admin/members/{id}/history` → `require_permission('attendance.read')`
- **Verbleibende Endpunkte (Welle 2):** Turnier-, Shop-, Blog- und Session-Mutationen bleiben bis zur isolierten Staging-E2E-Abnahme auf `require_staff()` / `require_owner()` (0 Ausfallrisiko).
- **Supabase/RLS:** Aktuell greift `index.php` via Service-Role-Key auf PostgREST zu; die serverseitige PHP-Autorisierung ist die primäre Gate-Schicht.
