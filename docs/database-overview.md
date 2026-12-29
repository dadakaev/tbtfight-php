# Database Overview (Ist-Zustand via `/rest/v1/`-Referenzen)

Quelle: Statische Code-Analyse von `index.php` und `lib/*.php` (Stand: 2026-12-29). Keine Produktions-DB-Änderungen durchgeführt.

## Bestehende Tabellen (21)
| Fachbereich | Tabelle | Refs | Zweck |
|---|---|---|---|
| Organisation | `gyms` | 3 | Club-Stammsatz (`slug=tbt`) |
| Organisation | `gym_settings` | 9 | Theme, Admin-Dock, Matten, Bankdaten, Programme, Trainer |
| Personen | `profiles` | 16 | Benutzer-/Mitgliederprofil, Rolle, `invite_code`, Kontaktdaten |
| Mitgliedschaft | `subscriptions` | 5 | Tarife/Abos je Mitglied (`category`, `price_per_month`, `status`) |
| Finanzen | `member_payments` | 13 | Forderungen & Zahlungseingänge (`pending`, `awaiting_confirmation`, `paid`, `overdue`, `partial`, `waived`) |
| Training | `class_types` | 1 | Trainingsarten/Gruppen |
| Training | `class_sessions` | 21 | Einzel- & Serientermine (`recurring_group_id`, `cancelled`, `mat`) |
| Training | `session_notes` | 3 | Trainingsplan/Notiz je Session |
| Training | `attendances` | 18 | Check-ins, Check-outs, Status, Punkte, Trainer-Notizen |
| Blog | `blog_posts` | 12 | Artikel (Slug, Excerpt, Cover, Tags, `published`) |
| Shop | `shop_products` | 7 | Produkte |
| Shop | `shop_variants` | 7 | Größen/Varianten & Bestand |
| Shop | `shop_categories` | 2 | Produktkategorien |
| Shop | `shop_coupons` | 6 | Rabattcodes |
| Shop | `shop_orders` | 5 | Bestellungen |
| Shop | `shop_order_items` | 3 | Bestellpositionen |
| Shop | `shop_product_views` | 1 | Produkt-Aufrufe |
| Turnier | `tournaments` | 7 | Turniere |
| Turnier | `tournament_registrations` | 8 | Anmeldungen & Waage |
| Turnier | `tournament_divisions` | 5 | Klassen/Divisionen |
| Turnier | `tournament_matches` | 14 | Kämpfe, Reihenfolge & Ergebnisse |

Zusätzlich: **2 RPC-Aufrufe** (`/rest/v1/rpc/...`).

## Wichtige Grundregeln für zukünftige Erweiterungen
- Nur **additive Migrationen** (`CREATE TABLE IF NOT EXISTS`, nullable Spalten).
- Bestehende Tabellen wiederverwenden statt Duplikate anlegen (`profiles`, `subscriptions`, `member_payments`, `class_sessions`, `attendances`, `shop_*`, `tournament_*`).
- Alle neuen Tabellen für künftige Multi-Club-Fähigkeit mit `gym_id` versehen.
- Keine destruktiven Änderungen ohne explizite Freigabe & vorherigen Snapshot.
