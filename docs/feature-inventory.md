# Feature Inventory & Mapping (Bestand → Zielbereich)

Jede bestehende Funktion ist ihrem Zielbereich zugeordnet — keine Funktion wird entfernt.

| Bestehende Funktion | Ist-Ort | Zielbereich | Status |
|---|---|---|---|
| Mitgliederliste (Checkliste & Excel) | `admin-members.js` | 02 Mitglieder (`/admin/members`) | Erhalten |
| Suche, Filter, Sortierung, CSV-Export | `admin-members.js` | 02 Mitglieder | Erhalten |
| Mitglied anlegen + Einmal-Code (8-stellig) | `admin-members.js` + `index.php` | 02 Mitglieder | Erhalten |
| Tarife/Verträge bearbeiten | `admin-members.js` + `subscriptions` | 02 Mitglieder + 05 Finanzen | Erhalten |
| Trainingshistorie je Mitglied | `GET /api/admin/members/{id}/history` | 02 Mitgliederakte (Tab Training) | Erhalten (bereits vorhanden!) |
| Barzahlung erfassen | `admin-members.js` + `/api/staff/cash-payment` | 05 Finanzen + Quick-Action | Erhalten |
| Zahlungsübersicht, Überweisung bestätigen/ablehnen | `admin-members.js` + `member_payments` | 05 Finanzen (`/admin/finance`) | Erhalten |
| Live-QR-Code (HMAC 2-Min.-Fenster) | `admin-checkin.js` + `lib/checkin.php` | 03 Training & Check-in (`/admin/training`) | Erhalten |
| Sessions & Serien (Mo–Fr, edit/cancel/delete, scope) | `admin-checkin.js` + `class_sessions` | 03 Training & Check-in | Erhalten (bereits vorhanden!) |
| Wochenkalender / Listenansicht | `admin-checkin.js` | 03 Training & Check-in | Erhalten |
| Teilnehmerliste, Check-Out, Punkte, Notizen | `admin-checkin.js` + `attendances` | 03 Training & Check-in | Erhalten |
| Matten-Konfiguration & Zuweisung | `admin-checkin.js` + `gym_settings` | 03 Training (operativ) / 10 Einstellungen (Setup) | Erhalten |
| Turnier-Verwaltung, Waage, Divisionen | `admin-turnier.js` + `lib/tournament.php` | 07 Turniere (`/admin/tournaments`) | Erhalten |
| Live-Board, Warteschlange, Ergebnisse, Archiv | `admin-turnier.js` + `/turnier` | 07 Turniere + Öffentlich | Erhalten (bereits vorhanden!) |
| Blog-Editor (CRUD, Cover, Tags, DE/RU) | `admin-blog.js` + `blog_posts` | 08 Kommunikation (`/admin/communication`) | Erhalten |
| Shop: Produkte, Varianten, Kategorien, Coupons, Bestellungen, Views | `shop-admin.js` + `lib/shop.php` | 06 Shop (`/admin/shop`) | Erhalten (bereits vorhanden!) |
| Trainer-Profile, Erfolge, Foto-Upload | `admin-settings.js` + `lib/trainers.php` | 04 Team & Trainer (`/admin/team`) | Erhalten |
| Design (fest auf Noir Dunkel), Programme, Admin-Dock | `admin-settings.js`, `admin-dock.js`, `lib/theme.php` | 10 Einstellungen (`/admin/settings`) | Erhalten |
| Quick-Action-Bar & Live-Heute-Pill | `admin.html` + `admin-dock.js` | 01 Dashboard & Global | Neu in Phase 0/1 |
| Mitglieder-Kabinett (`/dashboard`) | `dashboard.html` | Mitglieder-App | Erhalten |
| QR-Scanner (`/scan`) | `scan.html` | Mitglieder-App | Erhalten |
| DE/RU Sprachumschaltung | `assets/i18n.js` | Global | Erhalten |
| PWA (Manifest, Service Worker, Install-Prompt) | `manifest.json`, `sw.js`, `pwa-install.js` | Global | Erhalten |
