# Implementation Roadmap

## Phase 0 — Analyse & Absicherung (DONE)
- Repository-Audit, API-/Rollen-/Tabellen-Inventar, Feature-Mapping
- Sicherheits-Basis (`65fdb2e`), Modularisierung von `admin.html` (`6.385 → 1.402 Z.`)
- Persistente Projektdokumentation unter `docs/`

## Phase 1 — Informationsarchitektur, Navigation & Dashboard (AKTIV)
- **NAV-001:** Kompatible Server-Routen für alle 10 Zielbereiche (`/admin/dashboard`, `/admin/members`, `/admin/training`, `/admin/team`, `/admin/finance`, `/admin/shop`, `/admin/tournaments`, `/admin/communication`, `/admin/analytics`, `/admin/settings`) + Erhalt von `/admin`, `/admin/checkin`, `/admin/mitglieder`
- **NAV-002:** Einklappbare Desktop-Sidebar (5 Gruppen, `localStorage`-Persistenz) + URL-Sync (`pushState`/`popstate`) + Mobile Bottom-Dock (`Übersicht`, `Mitglieder`, **`Check-in`**, `Training`, `Mehr`) unter Erhalt gespeicherter `adminDock`-Settings
- **DASH-001:** Neues Admin-Dashboard als Startbereich (`/admin/dashboard`) mit realen KPI-Karten (klickbar/drill-down), heutigem Trainingsplan, offenen Prüfungen/Aufgaben & Schnellaktionen (keine Demo-Werte!)
- **NAV-003:** Globale Suche (berechtigungsabhängig über Mitglieder, Trainings, Turniere, Bestellungen, Artikel)

## Phase 2 — Fachliche & technische Entkopplung
- `index.php` API-Routen schrittweise nach `lib/api_*.php` aufteilen
- Rate-Limit auf öffentliche Shop-Mutationen (`/api/shop/orders`, `/api/shop/coupon/check`)
- Granulares Permission-System (`lib/permissions.php`) + Audit-Log-Helfer
- Zentrale digitale Mitgliederakte (Tabs über bestehende Endpunkte)

## Phase 3 — Operative Clubverwaltung
- Probetraining-Workflow, Familien-/Eltern-Verknüpfung, Aufgabenverwaltung, Mahnwesen-Vorschau, Kommunikationszentrum, Statistiken & Inaktivitäts-Hinweise

## Phase 4 — Mitglieder-App & Sportliche Entwicklung
- `/dashboard`-Ausbau (Digitaler Mitgliedsausweis, Trainingsplan, Fortschritt/Graduierungen, Wettkämpfe, Familie)

## Phase 5 — Turnier, Shop & Modulübergreifende Prozesse
- Verknüpfung Turnierergebnisse → Mitgliederakte, Startgebühren/Shop → Finanzen, Bestandsbewegungs-Protokoll

## Phase 6 — Stabilisierung, QA & Skalierbarkeit
- Automatisierte Tests, Responsive-Matrix (320–1920 px), DE/RU-Check, Performance-Audit, Multi-Club-Readiness
