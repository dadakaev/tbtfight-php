# Member Profile Audit (`MEM-002`)

Stand: 2026-12-29 · Implementierung: `assets/admin-member-profile.js`

| Tab | Vorhandene Daten | Datenquelle | Edit/Save | Berechtigung | Fehlend / Phase |
|---|---|---|---|---|---|
| 1. Übersicht | Name, Rolle, Telefon, E-Mail, Registrierungsdatum, Kurz-ID, Invite-Code (owner) | `allMembersCache` | Nein (über Zeilen-Action `Bearbeiten`) | Staff (`invite_code` nur Owner) | Adresse, Notfallkontakt, Familie (`FAMILY-001`) |
| 2. Mitgliedschaft | Status, Kategorie, Preis/Monat, Zahlungsart | `allMembersCache.subscription` | Schnellaktion `Tarif` (owner) | Staff lesend / Owner editierend | Laufzeit, Pausierungs-/Vertragshistorie (Phase 3) |
| 3. Training | Check-Ins, Datum, Matte, Status (bis 25 neueste) | `GET /api/admin/members/{id}/history` | Nur lesend | Staff (`attendance.read`) | Pagination & Filter |
| 4. Sportliche Entwicklung | Check-In-Summe, Punkte-Summe | `history` | Nein | Staff | Gürtelgrad & Graduierungshistorie (`GRAD-001`) |
| 5. Finanzen | Offene Beiträge, letzte Zahlung | `allMembersCache` | Schnellaktion `Barzahlung`/`Tarif` | **Nur Owner/Dev** | Einzelzahlungsliste je Mitglied |
| 6. Wettkämpfe | — | — | — | Staff | Turnierergebnisse verknüpfen (`TOUR-001`) |
| 7. Dokumente | — | — | — | Owner/Staff | Additive Migration + Upload (Phase 3) |
| 8. Notizen | Interne Trainernotizen aus Anwesenheiten | `history.performance_note` | In Session-Check-in | **Nur Staff (nie Mitglied!)** | Freitext-Verwaltungsnotizen (Phase 3) |

## Mobile-UX-Bewertung: Modal vs. eigene Detailseite
- Auf **Desktop (≥768 px)** ist das zentrierte Modal (`max-width: 680px`) schnell und bewahrt den Filter-/Scroll-Zustand der Mitgliederliste.
- Auf **Smartphones (≤640 px)** ist ein Fullscreen-Sheet/Detailview besser bedienbar als ein kleines Modal — wird in Phase 2b CSS-seitig als Fullscreen-Sheet (`100dvh`, `border-radius: 0`, Sticky Header/Tabs) optimiert.
- Direkte Verlinkbarkeit (`/admin/members/{id}`) bleibt als kompatibles Upgrade für Phase 3 vorgemerkt, ohne aktuelle Filter-Zustände zu brechen.
