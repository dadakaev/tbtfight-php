# Target Architecture — Zielzustand

## Prinzip
Evolutionärer Ausbau auf dem bestehenden **PHP 8.3 + Vanilla JS + Supabase**-Stack (kein Framework-Wechsel, keine zerstörerischen Umzüge, alle bestehenden URLs bleiben erreichbar).

## 1. Club-Panel Informationsarchitektur (10 Bereiche in 5 Gruppen)
| Gruppe | Nr. | Bereich | Zielroute | Kompatibilitäts-Aliase |
|---|---|---|---|---|
| Übersicht | 01 | Dashboard | `/admin/dashboard` | `/admin` |
| Clubmanagement | 02 | Mitglieder | `/admin/members` | `/admin/mitglieder` |
| Clubmanagement | 03 | Training & Check-in | `/admin/training` | `/admin/checkin` |
| Clubmanagement | 04 | Team & Trainer | `/admin/team` | — |
| Geschäftsverwaltung | 05 | Finanzen | `/admin/finance` | — |
| Geschäftsverwaltung | 06 | Shop | `/admin/shop` | — |
| Sport & Kommunikation | 07 | Turniere & Wettkämpfe | `/admin/tournaments` | — |
| Sport & Kommunikation | 08 | Kommunikation | `/admin/communication` | — |
| Analyse & System | 09 | Statistiken | `/admin/analytics` | — |
| Analyse & System | 10 | Einstellungen | `/admin/settings` | — |

## 2. Navigation
- **Desktop:** Einklappbare Sidebar mit den 5 Gruppen, aktivem Zustand, Persistenz in `localStorage`, berechtigungsabhängiger Sichtbarkeit.
- **Mobile:** Bottom-Dock mit 5 Primäraktionen (`Übersicht`, `Mitglieder`, **`Check-in`**, `Training`, `Mehr`) — bestehende `adminDock`-Konfiguration bleibt erhalten.
- **Browser-History:** `history.pushState` / `popstate` synchronisiert aktiven Bereich mit echter `/admin/*`-URL.

## 3. Geplante Modul-Entkopplung
- **Backend (`routes/` oder `lib/api_*.php`):** Schrittweise Auslagerung aus `index.php` nach Fachbereich (`members`, `training`, `finance`, `shop`, `tournaments`, `communication`, `analytics`, `settings`, `permissions`, `audit`).
- **Frontend (`assets/`):**
  - Neu: `admin-nav.js` (Sidebar + URL-Router + Feature-Flags + globale Suche), `admin-dashboard.js` (KPIs & Aufgaben), `admin-analytics.js`, `admin-finance.js`, `admin-team.js`, `admin-trials.js`, `admin-tasks.js`.
  - Bestehend beibehalten & schrittweise trennen: `admin-members.js`, `admin-checkin.js`, `admin-settings.js`, `admin-turnier.js`, `admin-blog.js`, `admin-dock.js`, `shop-admin.js`.
- **Feature-Flags:** `dashboard_v2`, `navigation_v2`, `member_profile_v2`, `finance_v2`, `training_v2`, `family_management`, `trial_training`, `graduation_system`, `communication_center`, `analytics`, `task_management` (konfigurierbar über `config.php` / `gym_settings`, ohne funktionslose Platzhalter-Buttons).

## 4. Perspektivische SaaS-Fähigkeit
- Bestehendes `gyms`-Konzept (`gym_id`) konsequent in allen neuen Tabellen und Services mitführen.
- Keine neuen hartcodierten Club-IDs/Namen in Logikmodulen.
