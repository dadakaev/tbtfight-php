# Dashboard KPI Definitions

Keine erfundenen oder hardcoded Kennzahlen. Alle aktiven Werte stammen aus realen API-Caches (`allMembersCache`, `sessionsCache`, `tab-badge-*`, `kpi-val-*`).

| Kennzahl | Datenquelle / API | Berechnung / Status | Zeitraum / TZ | Berechtigung | Zielroute | Fehlende Daten |
|---|---|---|---|---|---|---|
| Mitglieder (Gesamt) | `GET /api/admin/overview` → `allMembersCache.length` | Anzahl Profile | Aktuell | Staff | `/admin/members` | `–` |
| Aktiver Tarif | `allMembersCache` | `subscription_status === 'active'` | Aktuell | Staff | `/admin/members` | `–` |
| Pausiert | `allMembersCache` | `subscription_status === 'paused'` | Aktuell | Staff | `/admin/members` | `–` |
| Ohne Tarif | `allMembersCache` | `total - active - paused` | Aktuell | Staff | `/admin/members` | `–` |
| Check-Ins (7 Tage) | `GET /api/admin/overview` (`#kpi-val-checkins`) | Bestätigte Check-Ins | 7 Tage / `Europe/Vienna` | Staff | `/admin/training` | `–` |
| Heutige Sessions | `sessionsCache` | `viennaDateKey(starts_at) === today` | Heute / `Europe/Vienna` | Staff | `/admin/training` | Leerzustand |
| Zur Prüfung (Überweisungen) | `#kpi-val-awaiting` | `status = awaiting_confirmation` | Aktuell | **Owner/Dev only** | `/admin/finance` | Ausgeblendet |
| Offene Turnier-Anmeldungen | `#tab-badge-tourn-pending` | `status = pending` | Aktuell | Staff | `/admin/tournaments` | Ausgeblendet |
| Offene Shop-Bestellungen | `#tab-badge-shop-open` | Nicht abgeschlossen/storniert | Aktuell | Staff | `/admin/shop` | Ausgeblendet |

## Noch nicht verfügbar (keine Platzhalter-Werte!)
- **Neue Mitglieder im Monat / Entwicklung zum Vormonat:** erfordert dedizierte Aggregationsabfrage in Phase 3 (`STAT-001`).
- **Überfällige Zahlungen / Auslaufende Verträge:** folgt mit Vertrags-/Mahnwesen-Erweiterung (`FIN-001` v2).
- **Probetrainings / Offene Aufgaben:** erfordern additive DB-Tabellen (`TRIAL-001`, `TASK-001`).
