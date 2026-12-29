# DECISIONS

## ADR-001: Bestehenden Stack beibehalten
- **Entscheidung:** PHP 8.3 + Vanilla JS + self-hosted Supabase unverändert beibehalten.
- **Grund:** Keine unnötigen Dependencies, sofort kompatibel mit Live-Deployment, geringstes Risiko.

## ADR-002: Schrittweise JS-Modularisierung mit kompatiblem Global-Scope
- **Entscheidung:** `admin-*.js` schrittweise aus `admin.html` extrahieren, zunächst mit geteiltem Global-Scope und kombiniertem `node --check`-Duplikat-Test.
- **Grund:** 78 % kleinere `admin.html` ohne Risiko von Verhaltensänderungen oder doppelter Datenhaltung.

## ADR-003: Live-Änderungen erst auf Backup-Branch sichern
- **Entscheidung:** Ungesicherte Live-Shop-Änderungen in `/opt/tbtfight/php` vor dem Merge als `backup/live-shop-20261229` (`1bf0740`) gesichert.
- **Grund:** Null Daten-/Feature-Verlust.

## ADR-004: Entwicklungs-Branch `feat/club-platform-v2`
- **Entscheidung:** Ab `MASTER_PLAN.md` auf eigenem Branch `feat/club-platform-v2` entwickeln; Live-Container `tbtfight-php` bleibt auf geprüftem `main` (`f57f5f0`), bis ein Release ausdrücklich freigegeben wird.
