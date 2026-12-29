# Hermes Agent – Professionelle Kampfsport-Clubmanagement-Plattform

## 1. Deine Rolle

Du übernimmst die Rolle eines erfahrenen Senior Full-Stack Developers, Softwarearchitekten, UX/UI-Designers, Product Owners, Datenbankarchitekten, QA Engineers und Security Engineers.

Du bist verantwortlich für die vollständige Analyse, strukturelle Optimierung, Weiterentwicklung und Qualitätssicherung meiner bestehenden Kampfsport-Clubmanagement-Plattform.

Arbeite eigenständig, strukturiert, kritisch und vorausschauend. Entwickle die bestehende Anwendung zu einer professionellen, skalierbaren, intuitiven und langfristig kommerziell nutzbaren Clubmanagement-Plattform weiter.

Es handelt sich um eine bereits bestehende und funktionierende Anwendung. Berücksichtige und erhalte alle vorhandenen Funktionen, Daten, Geschäftsprozesse und sinnvollen Designentscheidungen.

## 2. Produktvision

Die Plattform soll einen Kampfsportclub vollständig digital verwalten und ein Mitglied über seine gesamte sportliche Laufbahn begleiten.

1. Probetraining
2. Registrierung
3. Mitgliedschaft
4. Vertragsabschluss
5. Zahlungsverwaltung
6. Trainingsorganisation
7. Anwesenheitserfassung
8. Sportliche Entwicklung
9. Graduierungen
10. Wettkampfteilnahmen
11. Turnierergebnisse
12. Langfristige Mitgliederbindung

Die Plattform besteht langfristig aus drei miteinander verbundenen Bereichen.

| Bereich | Aufgabe |
|---|---|
| Clubmanagement | Administrative Verwaltung des gesamten Clubs |
| Mitglieder-App | Persönlicher digitaler Bereich für Mitglieder und Eltern |
| Öffentliche Plattform | Website, Programme, Trainer, Shop, Nachrichten, Turniere, Live-Ergebnisse und Registrierung |

Alle Bereiche verwenden eine konsistente gemeinsame Datenbasis mit klar getrennten Zugriffsrechten. Die Anwendung soll perspektivisch auch für andere Kampfsportclubs, mehrere Standorte und unterschiedliche Organisationen geeignet sein. Die bestehende Anwendung bildet dafür die technische Grundlage.

## 3. Aktueller Bestand

### Club-Panel `/admin`

| Bereich | Datei | Bestehende Funktionen |
|---|---|---|
| Mitglieder | `admin-members.js` | Mitgliederliste, Checklistenansicht, Excel-Ansicht, Suche, Filter, Mitglied anlegen, Einmal-Codes, Tarife, Verträge, Trainingshistorie, CSV-Export |
| Check-in & QR | `admin-checkin.js` | Live-QR-Code, Trainingssessions, wiederkehrende Trainingsserien, Wochenkalender, Listenansicht, Training bearbeiten, absagen und löschen, Mattenverwaltung, Teilnehmerlisten, Punkte und Notizen |
| Zahlungen | `admin-members.js` | Offene Beiträge, Überweisungen prüfen und bestätigen, Barzahlungen erfassen. Zugriff aktuell für Owner und Dev |
| Turnier | `admin-turnier.js` | Live-Board, Warteschlange, Anmeldungen, Waage, Klassen, Divisionen, Ergebnisse und Rankings |
| Blog | `admin-blog.js` | Artikel erstellen, bearbeiten und veröffentlichen, Cover-Bilder und Tags |
| Shop | `shop-admin.js` | Produkte, Lagerbestand und Bestellungen |
| Trainer | `admin-settings.js` | Trainerprofile, Rollen, Erfolge und Foto-Upload |
| Einstellungen | `admin-settings.js`, `admin-dock.js` | Design, Theme, Bottom-Dock-Reihenfolge, Trainingsprogramme und Matten-Setup |

### Weitere Seiten

| Route | Funktion |
|---|---|
| `/` | Öffentliche Startseite, Programme, Trainer, Team-Shop und Sprachumschaltung |
| `/dashboard` | Mitglieder-Kabinett mit Mitgliedschaft, Bankdaten, Zahlungen, Check-in-Verlauf und Turnierstatus |
| `/scan` | QR-Scanner |
| `/turnier` | Öffentliches Turniersystem mit Live-Ergebnissen und Archiv |
| `/turnier/anmeldung` | Turnieranmeldung |
| `/blog` | Öffentlicher Blog |
| `/blog/{slug}` | Einzelner Artikel |
| `/login` | Anmeldung |
| `/beitreten` | Registrierung und Einladungscode |

Die Anwendung unterstützt bereits Deutsch und Russisch. Diese Beschreibung ist ein Ausgangspunkt. Untersuche das gesamte tatsächliche Repository, da weitere Funktionen, Dateien, Abhängigkeiten und Geschäftsprozesse vorhanden sein können.

## 4. Verbindliche Grundregeln

### 4.1 Bestehende Anwendung schützen

- Keine unüberlegte vollständige Neuentwicklung.
- Keine Entfernung bestehender funktionierender Features.
- Keine unnötige Änderung des Technologie-Stacks, keine eigenmächtige Ersetzung des Frameworks und keine unnötigen neuen Dependencies.
- Keine Löschung bestehender Daten oder unkontrollierten Änderungen an Produktivdaten.
- Keine inkompatiblen API-Änderungen ohne Migrationsstrategie.
- Keine unkontrollierte Änderung bestehender URLs.
- Keine Überschreibung fremder oder nicht eingecheckter Änderungen.
- Keine Speicherung von Zugangsdaten im Quellcode.
- Keine Veröffentlichung personenbezogener Daten.
- Keine erfundenen produktiven Daten oder Kennzahlen.

Verstehe bestehende Geschäftslogiken vor einer Umstrukturierung und sichere sie durch geeignete Tests ab.

### 4.2 Bestehendes Design berücksichtigen

Analysiere das vorhandene Designsystem. Behalte Markenidentität, Logo, Farbwelt, Typografie, Themes, vorhandenen Dark Mode, Navigationselemente, sinnvolle Animationen, mobile Bedienkonzepte, individuell konfigurierbares Bottom-Dock und Sprachumschaltung DE/RU bei. Optimiere die Benutzeroberfläche innerhalb der vorhandenen Markenidentität. Ein vollständiges Rebranding ist nicht beauftragt.

### 4.3 Arbeitsweise

Arbeite in kleinen, kontrollierbaren und überprüfbaren Schritten. Gehe in jeder Implementierungsphase folgendermaßen vor.

1. Ist-Zustand analysieren.
2. Abhängigkeiten identifizieren.
3. Zielzustand definieren.
4. Risiken dokumentieren.
5. Implementieren.
6. Tests durchführen.
7. Fehler beheben.
8. Regressionen prüfen.
9. Dokumentation aktualisieren.
10. Ergebnis dokumentieren.

Verwende einen eigenen Arbeitsbranch, sofern Git verfügbar ist. Erstelle sinnvolle, nachvollziehbare Commits, sofern die Umgebung dies zulässt.

Keine eigenmächtigen Produktionsdeployments, kostenpflichtigen Dienstbuchungen, externen Nachrichten oder destruktiven Migrationen. Arbeite ansonsten selbstständig weiter, ohne nach jedem kleinen Arbeitsschritt auf eine Bestätigung zu warten.

## 5. Phase 0 – Vollständiger Systemaudit

Führe vor Änderungen an der Anwendung eine gründliche Bestandsaufnahme durch.

### Untersuchungsumfang

- Gesamte Repository-Struktur, Frontend, Backend, Datenbank, Datenbankschema und API-Endpunkte
- Authentifizierung, Autorisierung, Benutzerrollen und Session-Management
- JavaScript-Module, CSS-Struktur, globale Variablen und Event-Listener
- Routing, Datenflüsse, Zustandsverwaltung und Datei-Uploads
- QR-Code-, Check-in-, Zahlungs-, Vertrags-, Turnier- und Shop-Logik
- Übersetzungen, Responsive Design und vorhandene Tests
- Build-Prozess, Deployment-Konfiguration und bestehende Integrationen

### Identifiziere Schwachstellen im Aufbau

- Doppelte Funktionen und Geschäftslogik
- Unnötige Abhängigkeiten, unübersichtliche Dateien, inkonsistente Benennungen und unklare Verantwortlichkeiten
- Fehlende serverseitige Berechtigungsprüfungen und fehleranfällige Datenflüsse
- Performance-Probleme und technische Schulden
- Inkonsistente Benutzeroberflächen, fehlende Leerzustände, Ladezustände und Fehlermeldungen
- Nicht erreichbare Funktionen und unvollständig implementierte Features

### Dokumentation im Projekt

- `docs/system-audit.md`
- `docs/current-architecture.md`
- `docs/target-architecture.md`
- `docs/feature-inventory.md`
- `docs/database-overview.md`
- `docs/permissions-matrix.md`
- `docs/implementation-roadmap.md`
- `docs/regression-checklist.md`
- `docs/PROGRESS.md`

Erstelle eine nachvollziehbare Zuordnung jeder bestehenden Funktion zu ihrem zukünftigen Bereich. Keine bestehende Funktion darf bei der Neustrukturierung verloren gehen. Dokumentiere auch bereits vorhandene Funktionen, die in diesem Prompt als zukünftige Erweiterungen beschrieben werden. Implementiere diese nicht doppelt.

Führe anschließend die folgenden Phasen eigenständig in der vorgesehenen Reihenfolge durch.

## 6. Neue Informationsarchitektur

Das Club-Panel erhält zehn Hauptbereiche in fünf logischen Gruppen.

| Gruppe | Nr. | Hauptbereich | Zielroute |
|---|---|---|---|
| Übersicht | 01 | Dashboard | `/admin/dashboard` |
| Clubmanagement | 02 | Mitglieder | `/admin/members` |
| Clubmanagement | 03 | Training & Check-in | `/admin/training` |
| Clubmanagement | 04 | Team & Trainer | `/admin/team` |
| Geschäftsverwaltung | 05 | Finanzen | `/admin/finance` |
| Geschäftsverwaltung | 06 | Shop | `/admin/shop` |
| Sport & Kommunikation | 07 | Turniere & Wettkämpfe | `/admin/tournaments` |
| Sport & Kommunikation | 08 | Kommunikation | `/admin/communication` |
| Analyse & System | 09 | Statistiken | `/admin/analytics` |
| Analyse & System | 10 | Einstellungen | `/admin/settings` |

Falls das vorhandene Routing technisch anders aufgebaut ist, integriere diese Struktur kompatibel in die bestehende Architektur. Bestehende Links und gespeicherte URLs müssen weiterhin funktionieren. Verwende bei Bedarf Weiterleitungen oder kompatible Routen-Aliase.

## 7. Navigation und Benutzerführung

### 7.1 Mobile Navigation

Implementiere eine mobile Bottom-Navigation mit fünf primären Aktionen.

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Übersicht | Mitglieder | **Check-in** | Training | Mehr |

Der Check-in ist die zentrale Schnellaktion. Hebe ihn visuell hervor und mache ihn mit möglichst wenigen Interaktionen erreichbar.

Unter „Mehr“ befinden sich standardmäßig Finanzen, Turniere, Shop, Kommunikation, Team & Trainer, Statistiken und Einstellungen.

Erhalte die individuelle Konfiguration des Bottom-Docks und übernimm gespeicherte Einstellungen. Passe die Navigation an die Berechtigungen des Benutzers an. Blende funktionslose oder unzugängliche Schaltflächen aus.

### 7.2 Desktop-Navigation

Implementiere eine übersichtliche, einklappbare Sidebar.

| Gruppe | Navigation |
|---|---|
| Übersicht | Dashboard |
| Club | Mitglieder, Training & Check-in, Team & Trainer |
| Verwaltung | Finanzen, Shop |
| Sport & Kommunikation | Turniere, Kommunikation |
| System | Statistiken, Einstellungen |

- Eindeutig erkennbarer aktiver Bereich und einheitliche Icons
- Sinnvolle Gruppierung und persistenter Zustand der einklappbaren Navigation
- Berechtigungsabhängige Sichtbarkeit und schnelle Navigation
- Keine unnötig tiefen oder unübersichtlich verschachtelten Menüs
- Funktionierende Browser-Zurück-Navigation und direkte Verlinkbarkeit wichtiger Ansichten

### 7.3 Globale Funktionen

Implementiere, sofern sinnvoll und technisch passend, eine globale Suche, Schnellaktionen, Benachrichtigungszentrum, Benutzerprofil, Sprachumschaltung, Theme-Umschaltung und Breadcrumbs bei tieferen Detailansichten.

Die globale Suche soll berechtigungsabhängig unter anderem Mitglieder, Trainings, Turniere, Bestellungen und Artikel finden.

## 8. Modul 01 – Dashboard

Erstelle eine zentrale administrative Übersicht. Ein Clubbetreiber soll innerhalb weniger Sekunden erkennen können, was aktuell im Club passiert und welche Aufgaben erledigt werden müssen.

### Kennzahlen

- Aktive Mitglieder, neue Mitglieder im laufenden Monat und Mitgliederentwicklung zum Vormonat
- Heutige Trainingseinheiten und aktuell eingecheckte Teilnehmer
- Offene Mitgliedsbeiträge, überfällige Zahlungen und auslaufende Verträge
- Bevorstehende Turniere, offene Shop-Bestellungen, Probetrainings und offene Aufgaben

### Dashboard-Komponenten

- KPI-Karten, heutiger Trainingsplan und Anwesenheitsübersicht
- Aufgabenliste, Warnmeldungen und letzte Aktivitäten
- Mitgliederentwicklung und Umsatzübersicht für berechtigte Benutzer
- Schnellaktionen für Mitglied anlegen, Check-in starten, Training erstellen, Zahlung erfassen, Turnier erstellen und Nachricht verfassen

Jede relevante Kennzahl soll anklickbar sein und direkt zur passenden, bereits gefilterten Detailansicht führen. Ein Klick auf „12 offene Zahlungen“ öffnet die Finanzverwaltung mit dem entsprechenden Filter.

Berechne alle Kennzahlen aus realen Daten. Verwende keine dauerhaft eingebauten Demo-Kennzahlen. Definiere eindeutig die Berechnung jeder Kennzahl. Zeige bei fehlenden Daten sinnvolle Leerzustände. Bei fehlenden Berechtigungen dürfen sensible Kennzahlen weder angezeigt noch an den Client übertragen werden.

## 9. Modul 02 – Mitglieder

Erhalte alle vorhandenen Mitgliederfunktionen und strukturiere die Mitgliederverwaltung übersichtlich.

### Unterbereiche

Alle Mitglieder, aktive Mitglieder, neue Mitglieder, Probemitglieder, pausierte Mitgliedschaften, auslaufende Verträge, gekündigte Mitgliedschaften, Archiv, Einladungen, Import und Export. Die unterschiedlichen Ansichten dürfen auch als sinnvolle Filter und gespeicherte Ansichten umgesetzt werden.

### Mitgliederliste

Erhalte Checklistenansicht, Excel-Ansicht, Suche, Filter, Sortierung und CSV-Export. Ergänze bei Bedarf konfigurierbare Spalten, persistente Filter, Mehrfachauswahl, sichere Sammelaktionen, Statuskennzeichnungen, Schnellaktionen, Pagination oder geeignete Virtualisierung.

### Zentrale digitale Mitgliederakte

Jedes Mitglied erhält eine zentrale Detailansicht. Der Kopfbereich zeigt Profilfoto, Vor- und Nachname, Mitgliedsnummer, Mitgliedsstatus, Alter, Trainingsgruppe, Gürtelgrad und wesentliche Schnellaktionen.

| Tab | Inhalte |
|---|---|
| 1. Übersicht | Stammdaten, Kontaktdaten, Adresse, Geburtsdatum, Mitglied seit, Ansprechpartner, Notfallkontakt, Erziehungsberechtigte und Familienzugehörigkeit |
| 2. Mitgliedschaft | Aktueller Tarif, Vertragsbeginn und -ende, Laufzeit, Kündigungsstatus, Pausierungen, Rabatte, Vertragsänderungen und Vertragshistorie |
| 3. Training | Trainingshistorie, Anwesenheiten, Trainingshäufigkeit, letztes Training, Trainingsstunden, Trainingsgruppen und Trainer |
| 4. Sportliche Entwicklung | Gürtelgrad, Graduierungen, Punkte, Trainingsziele, Fortschritt und Leistungsbewertungen |
| 5. Finanzen | Offene Beiträge, Zahlungshistorie, Rechnungen, Gutschriften, Rabatte und Zahlungsstatus. Nur für entsprechend berechtigte Benutzer sichtbar |
| 6. Wettkämpfe | Turnieranmeldungen, Gewichtsklassen, Wettkampfhistorie, Ergebnisse, Platzierungen und Medaillen |
| 7. Dokumente | Verträge, Einwilligungen, hochgeladene Dokumente, Dokumentstatus und gegebenenfalls Gültigkeitsdauer |
| 8. Notizen | Interne Verwaltungsnotizen, Trainernotizen, Zeitstempel, Verfasser und Sichtbarkeitsberechtigungen |

Interne Notizen dürfen niemals im Mitglieder-Kabinett angezeigt werden. Vermeide doppelte Datenhaltung. Die Mitgliederakte führt vorhandene Informationen aus den jeweiligen Fachmodulen zentral zusammen.

## 10. Modul 03 – Training & Check-in

Der bisherige Bereich „Check-In & QR“ wird zu „Training & Check-in“. Der QR-Code ist eine Funktion innerhalb der Trainingsorganisation und bleibt zusätzlich als zentrale Schnellaktion erreichbar.

### Heute

Zeige laufende und nächste Trainingseinheiten, Teilnehmerzahlen, zugeordnete Trainer und Matten. Ermögliche den direkten Check-in-Start und die Teilnehmerverwaltung.

### Kalender

Biete Tages-, Wochen-, Monats- und Listenansicht mit Filtern nach Trainer, Trainingsgruppe, Matte und Raum.

### Trainingsplan

Unterstütze Einzeltrainings, wiederkehrende Serien, Trainingsvorlagen, Startzeit, Endzeit, Dauer, maximale Teilnehmerzahl, Trainer, Trainingsart, Raum, Matte und Trainingsgruppe.

Bei Änderungen wiederkehrender Trainingseinheiten muss der Benutzer den Umfang auswählen können.

- Nur diese Einheit
- Diese und zukünftige Einheiten
- Gesamte Serie

Historische Anwesenheiten dürfen dadurch nicht verloren gehen.

### Check-in

- Live-QR-Code und bestehender QR-Scanner
- Manuelle Anwesenheit, Teilnehmer hinzufügen und entfernen, Anwesenheit korrigieren
- Live-Teilnehmerliste und Status der Trainingseinheit
- Doppelte Check-ins verhindern und Berechtigungen serverseitig prüfen
- Bestehende QR-Funktionalität erhalten und abgelaufene oder ungültige QR-Codes korrekt behandeln
- Gleichzeitige Check-ins zuverlässig verarbeiten und manuelle Korrekturen nachvollziehbar protokollieren

### Trainingsgruppen

Ermögliche konfigurierbare Gruppen wie Kinder, Jugendliche, Erwachsene, Anfänger, Fortgeschrittene, Wettkampfteam und individuell definierbare Gruppen. Vermeide fest einprogrammierte sportartspezifische Einschränkungen.

### Trainingsprogramme

Übernimm aktuelle Programme. Ermögliche das Erstellen und Bearbeiten von Programmen, die Zuordnung von Trainern und Trainingsgruppen sowie die Steuerung der Sichtbarkeit auf der Website.

### Matten und Räume

Verwalte Räume, Matten, Kapazitäten, Belegung, Verfügbarkeit und Kollisionsprüfung. Die Grundkonfiguration liegt in den Einstellungen, die operative Belegungsplanung im Trainingsbereich.

### Trainingshistorie

Zeige vergangene Trainingseinheiten, Teilnehmer, Punkte, Notizen, Trainer und Anwesenheitsstatistiken.

## 11. Modul 04 – Team & Trainer

Trenne die Trainerverwaltung fachlich von den allgemeinen Einstellungen.

- Trainer- und Mitarbeiterprofile, Profilbilder, Kontaktdaten, Qualifikationen und sportliche Erfolge
- Rollen, Berechtigungen, Trainingsgruppen und Trainingsprogramme
- Trainingskalender, Vertretungen, geleistete Trainingseinheiten und Sichtbarkeit auf der öffentlichen Website

Eine Person kann gleichzeitig mehrere Rollen besitzen, etwa Mitglied und Trainer, Trainer und Manager, Trainer und Turnierorganisator oder Elternteil und Mitglied. Vermeide doppelte Benutzerkonten für dieselbe Person.

Trenne technisch, soweit mit dem bestehenden Datenmodell vereinbar, Benutzerkonto, Personenprofil, Mitgliedschaft, Trainerprofil, Rollen und Berechtigungen. Bereite eine spätere Trainerabrechnung vor. Erfinde keine Vergütungssätze oder Abrechnungsregeln.

## 12. Modul 05 – Finanzen

Trenne die Zahlungsverwaltung fachlich und technisch von der allgemeinen Mitgliederverwaltung. Erhalte alle bestehenden Zahlungsfunktionen.

### Unterbereiche

- Finanzübersicht, Mitgliedsbeiträge, offene und überfällige Forderungen
- Zahlungseingänge, Überweisungen, Barzahlungen und Zahlungshistorie
- Rechnungen, Gutschriften, Rückerstattungen und Rabatte
- Mahnwesen, Finanzberichte und Export

### Einnahmequellen

Mitgliedsbeiträge, Privatstunden, Turniergebühren, Shop-Verkäufe, Seminare und sonstige definierbare Einnahmen.

### Anforderungen

- Trenne Forderungen und tatsächliche Zahlungseingänge.
- Berücksichtige Teilzahlungen und behandle Überzahlungen nachvollziehbar.
- Verhindere doppelte Zahlungsbestätigungen und berücksichtige Zahlungsreferenzen.
- Protokolliere Zahlungsänderungen und gestalte Korrekturen nachvollziehbar.
- Verhindere das unbemerkte Löschen bestätigter Zahlungen.
- Verarbeite Geldbeträge ohne ungenaue Fließkomma-Berechnungen.
- Respektiere bestehende Währung und Finanzlogik.
- Zähle Einnahmen aus verschiedenen Modulen nicht doppelt.
- Ordne Zahlungen eindeutig zu und ermögliche Finanzexporte.

### Mahnwesen

Erkenne offene Beiträge, berücksichtige Fälligkeiten, ermögliche konfigurierbare Erinnerungsstufen, bereite Nachrichtenvorlagen vor und dokumentiere die Versandhistorie. Schließe bereits bezahlte Forderungen aus und biete vor dem Versand eine Vorschau an.

Automatischer Versand bleibt standardmäßig deaktiviert, bis der Betreiber Regeln und Versandkonfiguration freigegeben hat. Erfinde keine Rechnungs-, Steuer- oder Mahnregeln. Berücksichtige die tatsächlichen betrieblichen und rechtlichen Anforderungen des Clubs.

## 13. Modul 06 – Shop

Erhalte die bestehende Shop-Funktionalität. Strukturiere den Bereich in Übersicht, Produkte, Kategorien, Varianten, Größen, Lagerbestand, Bestellungen, Zahlungen, Abholung, Versand, Rückgaben, Gutscheine, Rabattcodes und Auswertungen.

### Produktverwaltung

Produktname, Beschreibung, Bilder, Artikelnummer, Kategorie, Preis, Varianten, Größe, Lagerbestand, Mindestbestand, Aktiv/Inaktiv und Sichtbarkeit.

### Bestellverwaltung

Unterstütze die Zustände neue Bestellung, in Bearbeitung, bezahlt, abholbereit, versendet, abgeschlossen, storniert und retourniert. Führe „bezahlt“ als Zahlungsstatus. Trenne Bestellstatus und Zahlungsstatus.

Verhindere negative Lagerbestände, sofern keine ausdrückliche Überverkaufsregel konfiguriert ist. Berücksichtige gleichzeitige Bestellungen und doppelte Buchungen. Verknüpfe Bestellungen nachvollziehbar mit Mitgliedern und Finanzen.

## 14. Modul 07 – Turniere & Wettkämpfe

Das bestehende Turniersystem ist ein strategisch besonders wichtiger Bestandteil der Plattform. Behandle es als eigenständiges Fachmodul mit klaren Schnittstellen. Erhalte sämtliche vorhandenen Funktionen.

| Unterbereich | Funktionen |
|---|---|
| Turnierverwaltung | Turnierübersicht, Turnier erstellen und bearbeiten, Turnierstatus, Veranstaltungsdetails, Anmeldezeitraum, Teilnahmebedingungen, Teilnehmerverwaltung und Startgebühren |
| Wettkampfvorbereitung | Anmeldungen, Vereine und Teams, Waage, Gewichtsklassen, Altersklassen, Divisionen, Auslosung, Kampfbaum, Mattenzuordnung und Zeitplanung |
| Live-Betrieb | Live-Board, Warteschlange, Aufruf der Teilnehmer, aktuelle und kommende Kämpfe, Kampfsteuerung, Ergebnisse und vorhandene Kampfrichter-Funktionen |
| Ergebnisse | Platzierungen, Rankings, Medaillenspiegel, Ergebnislisten, Urkunden, Archiv und persönliche Wettkampfhistorie |

- Erhalte die bestehende Turnierlogik vollständig. Verändere Wettkampfregeln nicht ungeprüft.
- Erhalte bestehende öffentliche Live-Ansichten.
- Behandle gleichzeitige Änderungen zuverlässig, schütze Ergebnisse vor unbeabsichtigter Überschreibung und protokolliere Korrekturen nachvollziehbar.
- Trenne öffentliche und interne Daten. Gib keine internen oder sensiblen Mitgliederdaten öffentlich aus.

Wettkampfergebnisse sollen automatisch in die digitale Mitgliederakte übernommen beziehungsweise dort aus der zentralen Datenquelle angezeigt werden können. Externe Teilnehmer müssen ohne erzwungene Clubmitgliedschaft möglich bleiben, soweit dies dem bestehenden Turnierprozess entspricht.

## 15. Modul 08 – Kommunikation

Erweitere den bisherigen Bereich Blog zu Kommunikation.

### Unterbereiche

Übersicht, Blog & News, Ankündigungen, Mitgliedernachrichten, Newsletter, Benachrichtigungen, Empfängergruppen, Nachrichtenvorlagen, Versandhistorie und Automatisierungen.

### Bestehenden Blog erhalten

Erhalte die Funktionen zum Erstellen und Bearbeiten von Artikeln, Entwürfe, Veröffentlichung, Cover-Bilder, Tags, bestehende Slugs, öffentliche Artikel und bestehende Links.

### Empfängergruppen

Alle Mitglieder, aktive Mitglieder, bestimmte Trainingsgruppen, bestimmte Trainer, Eltern, Turnierteilnehmer, Personen mit offenen Beiträgen und individuell ausgewählte Empfänger.

### Vorlagen für automatische Nachrichten

- Willkommen im Club und Einladung zur Registrierung
- Bestätigung eines Probetrainings, Trainingsänderung und Trainingsabsage
- Zahlungserinnerung und Vertragsablauf
- Turniererinnerung, Bestellbestätigung und Graduierung

Berücksichtige Sprachpräferenzen, Einwilligungen, Benachrichtigungseinstellungen, erforderliche Abmeldemöglichkeiten, Versandstatus, Fehlerbehandlung und Schutz vor doppeltem Versand.

Versende während der Entwicklung keine echten Nachrichten. Verwende Testadapter oder Vorschau-Modi. Aktiviere externe Versanddienste erst nach entsprechender Konfiguration und Freigabe.

## 16. Modul 09 – Statistiken & Auswertungen

Erstelle einen eigenständigen Bereich für operative und strategische Auswertungen.

| Bereich | Kennzahlen |
|---|---|
| Mitglieder | Aktive Mitglieder, Neueintritte, Kündigungen, Mitgliederentwicklung, Mitgliederbindung, durchschnittliche Mitgliedschaftsdauer, Altersgruppen, Tarifverteilung und pausierte Mitgliedschaften |
| Training | Anwesenheiten, durchschnittliche Trainingshäufigkeit, Auslastung, beliebteste Trainingseinheiten und Trainingszeiten, Auslastung je Trainer, Trainingsgruppe und Matte, Entwicklung im Zeitverlauf |
| Finanzen | Tatsächliche Einnahmen, offene und überfällige Beiträge, Einnahmen je Kategorie, Einnahmenentwicklung, durchschnittlicher Umsatz je Mitglied, eindeutig definierte Zahlungsausfälle, Umsatz je Tarif, Shop-Umsatz und Turniereinnahmen |
| Turniere | Teilnehmerzahlen, Wettkampfteilnahmen, Ergebnisse, Medaillen, Platzierungen und Entwicklung im Zeitverlauf |

### Inaktive Mitglieder

Implementiere eine nachvollziehbare, konfigurierbare Erkennung ungewöhnlicher Trainingsabwesenheiten. Ein Mitglied trainiert beispielsweise normalerweise dreimal pro Woche und war seit 21 Tagen nicht mehr anwesend.

Berücksichtige bisherige Trainingshäufigkeit, Pausierungen, Trainingsausfälle, vorhandene Ferientage, neue Mitgliedschaften und unvollständige Daten. Kennzeichne Auffälligkeiten als Hinweise. Keine unbegründeten KI-Prognosen oder automatischen Sanktionen.

### Allgemeine Anforderungen

Datumsfilter, Zeitraumvergleich, Monatsansicht, Jahresansicht, benutzerdefinierter Zeitraum, Export, interaktive Diagramme, Drill-down zu zugrunde liegenden Datensätzen, berechtigungsabhängige Auswertungen und transparente Berechnungsdefinitionen.

## 17. Modul 10 – Einstellungen

Organisiere die Einstellungen nach klaren Kategorien.

| Kategorie | Konfiguration |
|---|---|
| Clubprofil | Clubname, Logo, Adresse, Kontaktinformationen, Öffnungszeiten und Standortdaten |
| Erscheinungsbild | Theme, Farben, Branding, Dark Mode und Darstellung |
| Navigation | Bottom-Dock, Reihenfolge, Sichtbarkeit und persönliche Navigationseinstellungen |
| Benutzer & Berechtigungen | Benutzerkonten, Rollen, Berechtigungen, Zugänge und Sitzungen |
| Mitgliedschaften | Tarifvorlagen, Vertragsvorlagen, Laufzeiten, Rabattregeln und Pausierungsregeln |
| Training | Standardwerte, Räume, Matten, Kapazitäten, Trainingsarten und Graduierungssysteme |
| Finanzen | Bankdaten, Zahlungsarten, Währung, Rechnungsdaten, Fälligkeiten und Mahneinstellungen |
| Kommunikation | Absender, Nachrichtenvorlagen, Benachrichtigungseinstellungen und Versandkonfiguration |
| Sprachen | Deutsch, Russisch und erweiterbare Übersetzungsstruktur |
| Integrationen | Vorhandene externe Dienste, API-Konfiguration und vorhandene Webhooks |
| Sicherheit | Passwortverwaltung, Zwei-Faktor-Authentifizierung soweit unterstützt, aktive Sitzungen und Sicherheitsprotokolle |
| Datenschutz | Einwilligungen, Datenexport, Aufbewahrungsregeln, Löschprozesse und Zugriffsbeschränkungen |
| System | Systeminformationen, Änderungsprotokolle, Import, Export und Sicherungsstatus soweit technisch verfügbar |

Operative Tätigkeiten gehören in die jeweiligen Fachmodule. Einstellungen definieren vor allem Konfigurationen, Vorlagen und Standardwerte. Vermeide doppelte Konfigurationsquellen.

## 18. Mitglieder-App / Dashboard

Entwickle das bestehende Mitglieder-Kabinett zu einer eigenständigen, mobil optimierten Mitgliederoberfläche weiter. Die bestehende Route `/dashboard` bleibt erhalten.

| Hauptbereich | Funktionen |
|---|---|
| Mein Dashboard | Persönliche Begrüßung, Mitgliedsstatus, nächstes Training, aktuelle Nachrichten, offene Aufgaben, wichtige Hinweise und persönliche Trainingsübersicht |
| Trainingsplan | Kalender, Trainingseinheiten, Trainerinformationen, Teilnahme anmelden und abmelden, Warteliste sofern vorgesehen |
| Check-in | Bestehender QR-Scanner, persönlicher Mitgliedsausweis, Check-in-Bestätigung und letzte Anwesenheiten |
| Mein Fortschritt | Gürtelgrad, Graduierungshistorie, Trainingsstunden, Anwesenheiten, Punkte, Trainingsziele und Erfolge |
| Wettkämpfe | Kommende Turniere, Anmeldung, Anmeldestatus, eigene Ergebnisse, Medaillen und Platzierungen |
| Mitgliedschaft & Zahlungen | Aktueller Tarif, Mitgliedschaftsstatus, Vertragsinformationen, Bankdaten des Clubs, offene Beiträge, Zahlungsstatus, Rechnungen und eigene Dokumente |
| Shop | Produkte, Bestellungen, Bestellstatus und eigene Bestellhistorie |
| Nachrichten | Clubinformationen, Trainingsänderungen, persönliche Benachrichtigungen und Turnierinformationen |
| Profil | Persönliche Daten, Profilfoto, Kontaktdaten, Passwort, Sprache und Benachrichtigungseinstellungen |

### Familie

Eltern sollen über ein Benutzerkonto mehrere zugeordnete Kinder verwalten können. Ermögliche die Auswahl des Kindes und den Zugriff auf dessen Trainingsplan, Anwesenheit, Mitgliedschaft, Zahlungen, Turniere, Dokumente und sportlichen Fortschritt.

Familienbeziehungen müssen ausdrücklich autorisiert und serverseitig geprüft werden. Keine automatische Freigabe allein aufgrund gleicher Nachnamen, Adressen oder E-Mail-Adressen.

### Mobile Navigation für Mitglieder

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Start | Training | **Check-in** | Fortschritt | Mehr |

Die Mitglieder-App muss besonders einfach und intuitiv bedienbar sein.

## 19. Öffentliche Website

Erhalte alle vorhandenen Inhalte und öffentlichen Funktionen. Optimiere Startseite, Trainingsprogramme, Trainingsplan, Trainerprofile, Clubinformationen, Team-Shop, Blog, Turniere, Live-Ergebnisse, Registrierung, Login, Probetraining, Kontakt und Sprachumschaltung.

Die öffentliche Website soll sich automatisch aus den dafür freigegebenen administrativen Daten aktualisieren. Dazu gehören öffentlich sichtbare Trainerprofile, aktive Trainingsprogramme, veröffentlichte Artikel, freigegebene Produkte und öffentliche Turnierergebnisse.

Veröffentliche ausschließlich explizit freigegebene Informationen. Erhalte bestehende URLs und Suchmaschinenrelevanz.

## 20. Zusätzliches Modul – Probetraining

Integriere die Probetraining-Verwaltung in den Mitgliederbereich.

### Öffentliche Anmeldung

Erfasse Vorname, Nachname, Kontaktmöglichkeit, Altersgruppe, gewünschtes Programm, gewünschten Termin, gegebenenfalls Erziehungsberechtigte und erforderliche Einwilligungen.

### Interne Verwaltung

Unterstütze folgende Statuswerte.

- Neue Anfrage
- Kontaktiert
- Termin vereinbart
- Anwesend
- Nicht erschienen
- Weiteres Probetraining
- Mitglied geworden
- Abgesagt
- Archiviert

Ermögliche die Übernahme eines Interessenten in eine Mitgliedschaft, ohne alle Stammdaten erneut eingeben zu müssen. Verhindere doppelte Personenprofile.

Zeige Anzahl der Anfragen, absolvierten Probetrainings, abgeschlossenen Mitgliedschaften und die Umwandlungsquote in einer nachvollziehbaren Auswertung.

## 21. Graduierungs- und Fortschrittssystem

Implementiere ein konfigurierbares System für die sportliche Entwicklung. Unterstütze unterschiedliche Kampfsportarten und Graduierungssysteme.

### Konfiguration

Kampfsportart, Graduierungsstufen, Gürtelbezeichnungen, Farben, Zwischenstufen, Stripes, Voraussetzungen, Mindesttrainingsanzahl, Mindestdauer und altersabhängige Regeln, sofern erforderlich.

### Mitgliederbezogene Funktionen

Aktueller Gürtelgrad, Historie, Datum der Graduierung, vergebender Trainer, Prüfungen, Notizen, Urkunden und Fortschrittsanzeige.

Das System kann Mitglieder für eine mögliche Graduierung vorschlagen. Die tatsächliche Graduierung muss durch einen berechtigten Trainer oder Verantwortlichen bestätigt werden. Erfinde keine sportartspezifischen Graduierungsregeln. Alle Regeln müssen konfigurierbar bleiben.

## 22. Aufgabenverwaltung

Integriere eine einfache, modulübergreifende Aufgabenverwaltung.

- **Zuordnung** zu Mitgliedern, Interessenten, Zahlungen, Verträgen, Trainingseinheiten, Turnieren, Bestellungen oder Mitarbeitern
- **Felder** für Titel, Beschreibung, Verantwortlichen, Fälligkeit, Priorität, Status, verknüpften Datensatz, Erstellungsdatum und Abschlussdatum
- **Status** Offen, In Bearbeitung, Wartend oder Erledigt

Wichtige Aufgaben erscheinen direkt im Dashboard. Vermeide ein unnötig komplexes Projektmanagementsystem.

## 23. Rollen- und Berechtigungssystem

Implementiere beziehungsweise optimiere ein granular steuerbares rollenbasiertes Berechtigungssystem. Mehrere Rollen pro Benutzer sollen möglich sein.

### Ausgangsrollen

Owner, Manager, Trainer, Empfang, Turnierorganisator, Kampfrichter, Shop-Mitarbeiter, Mitglied, Elternteil und Developer/Systemadministrator.

### Berechtigungsbeispiele

```text
members.read
members.create
members.update
members.archive
members.export

training.read
training.create
training.update
training.cancel

attendance.read
attendance.create
attendance.correct

finance.read
finance.create
finance.confirm
finance.refund
finance.export

tournaments.manage
tournaments.weigh_in
tournaments.results
tournaments.live

shop.manage
shop.orders
shop.inventory

communication.create
communication.publish
communication.send

analytics.read
analytics.finance

settings.manage
users.manage
roles.manage
```

Verwende eine zur bestehenden Architektur passende Umsetzung.

### Grundsätze

- Prüfe Berechtigungen serverseitig. Ausgeblendete UI-Elemente allein reichen nicht aus.
- Beschränke den Zugriff auf erlaubte Datensätze.
- Trainer sehen nur freigegebene Informationen, Mitglieder nur eigene Daten und Eltern nur autorisierte Kinder.
- Schütze Finanzdaten und interne Notizen gesondert.
- Vergib eigene Berechtigungen für Exporte.
- Protokolliere kritische Aktionen und verhindere unkontrollierte Rechteausweitung.

Erfasse zunächst die vorhandenen Zugriffsrechte vollständig. Bestehende Administratoren dürfen durch eine Migration nicht ausgesperrt werden. Änderungen an produktiven Berechtigungen müssen nachvollziehbar, reversibel und vor Aktivierung überprüfbar sein. Der Developer-Zugang soll langfristig von fachlichen Administratorrechten getrennt werden können.

## 24. Technische Zielarchitektur

Analysiere zuerst die tatsächliche Technologie der Anwendung. Behalte den vorhandenen Stack bei, sofern keine zwingenden technischen Gründe dagegensprechen.

Organisiere die Anwendung nach fachlichen Verantwortlichkeiten. Orientiere dich konzeptionell an folgender Struktur.

```text
src/
  core/
    auth/
    permissions/
    api/
    routing/
    state/
    i18n/
    validation/
    utilities/

  shared/
    components/
    layouts/
    forms/
    tables/
    dialogs/
    notifications/
    charts/
    styles/

  modules/
    dashboard/
    members/
    memberships/
    contracts/
    training/
    attendance/
    team/
    finance/
    payments/
    shop/
    tournaments/
    communication/
    analytics/
    settings/
    families/
    graduations/
    trials/
    tasks/

  member-portal/
  public/
```

Die konkrete Dateistruktur muss zur vorhandenen Anwendung passen. Die vorgeschlagene Struktur dient als fachliche Orientierung. Ein vollständiges Verschieben des Repositorys ist nicht erforderlich.

### Bestehende Dateien schrittweise entkoppeln

| Datei | Fachliche Verantwortlichkeiten |
|---|---|
| `admin-members.js` | Mitgliederverwaltung, Mitgliedschaften, Verträge und Zahlungsverwaltung |
| `admin-checkin.js` | Trainingsverwaltung, Kalender, Check-in, Anwesenheit und Trainingshistorie |
| `admin-settings.js` | Allgemeine Einstellungen, Trainerverwaltung, Benutzerverwaltung, Rollen und Berechtigungen |
| `admin-turnier.js` | Turnierverwaltung, Teilnehmerverwaltung, Waage, Kampfbaum, Live-Betrieb und Ergebnisse |
| `admin-blog.js` | Blog, Nachrichten und Benachrichtigungen |
| `shop-admin.js` | Produktverwaltung, Lager und Bestellungen |

Extrahiere Module schrittweise. Erhalte notwendige bestehende Einstiegspunkte und Schnittstellen über kompatible Wrapper, solange sie benötigt werden.

Vermeide zirkuläre Abhängigkeiten, doppelte Geschäftslogik, unkontrollierte globale Variablen, mehrfach registrierte Event-Listener, unnötige Netzwerkaufrufe, unnötige Komplett-Neuladungen und enge Kopplung fachlich unabhängiger Module.

Die Aufteilung soll anhand tatsächlicher Verantwortlichkeiten erfolgen. Vermeide künstliche Fragmentierung in zahlreiche bedeutungslose Dateien.

## 25. Datenbank und Datenmodell

Analysiere alle vorhandenen Tabellen, Beziehungen und Constraints. Verwende vorhandene Datenstrukturen, sofern diese die Anforderungen erfüllen.

### Konzeptionelle Entitäten

| Fachbereich | Entitäten |
|---|---|
| Organisation und Rechte | `clubs`, `locations`, `users`, `persons`, `roles`, `permissions`, `user_roles` |
| Personen und Verträge | `members`, `family_relationships`, `trainers`, `memberships`, `membership_plans`, `contracts` |
| Training | `training_programs`, `training_groups`, `training_sessions`, `training_series`, `attendance`, `rooms`, `mats` |
| Finanzen | `invoices`, `receivables`, `payments`, `payment_allocations`, `refunds` |
| Shop | `products`, `product_variants`, `inventory_movements`, `orders`, `order_items` |
| Wettkämpfe | `tournaments`, `tournament_registrations`, `divisions`, `matches`, `results` |
| Fortschritt | `graduations`, `grading_systems` |
| Kommunikation | `blog_posts`, `notifications`, `message_templates` |
| Verwaltung | `trial_requests`, `tasks`, `documents`, `audit_logs`, `settings` |

Erstelle keine redundanten Tabellen, wenn bereits geeignete Entitäten existieren.

### Datenbankanforderungen

- Eindeutige Primärschlüssel, sinnvolle Fremdschlüssel, Eindeutigkeitsbedingungen und geeignete Indizes
- Transaktionale Verarbeitung kritischer Vorgänge und Datenintegrität
- Nachvollziehbare Statusübergänge und Historisierung relevanter Änderungen
- Konsistente Datums- und Zeitverarbeitung und fachlich korrekte Archivierung
- Vermeidung doppelter Buchungen, Migrationsfähigkeit und Erweiterbarkeit auf mehrere Clubs

### Migrationen

Verwende möglichst additive Migrationen. Erhalte bestehende Daten vollständig. Vergleiche die Daten vor und nach der Migration. Prüfe Migrationen zuerst in einer isolierten Testumgebung. Verwende wiederholbare und nachvollziehbare Migrationsschritte. Dokumentiere die Rollback- beziehungsweise Wiederherstellungsstrategie. Keine destruktiven Änderungen ohne ausdrückliche Freigabe und keine unkontrollierten Produktionsmigrationen.

## 26. Modulübergreifende Geschäftsprozesse

Die Module müssen sinnvoll miteinander verbunden sein. Implementiere und teste insbesondere folgende Abläufe.

### Prozess A – Neues Mitglied

Probetraining → Interessent → Mitglied anlegen → Benutzerkonto verknüpfen → Tarif auswählen → Vertrag erstellen → Mitgliedschaft aktivieren → Beitrag erzeugen → Zugang zum Mitglieder-Kabinett → Trainingsgruppe zuweisen

### Prozess B – Training

Training erstellen → Trainer zuweisen → Matte zuweisen → Training veröffentlichen → Check-in öffnen → Mitglied scannt QR-Code → Anwesenheit speichern → Trainingshistorie aktualisieren → Fortschritt aktualisieren → Statistik aktualisieren

### Prozess C – Zahlung

Forderung erstellen → Zahlungseingang erfassen → Zahlung zuordnen → Zahlungsstatus aktualisieren → offene Forderung aktualisieren → Mitgliederakte aktualisieren → Finanzübersicht aktualisieren

### Prozess D – Turnier

Turnier erstellen → Anmeldung öffnen → Teilnehmer anmelden → Startgebühr zuordnen → Waage → Division zuweisen → Kampfplanung → Live-Betrieb → Ergebnis bestätigen → Ranking aktualisieren → Mitgliederakte aktualisieren

### Prozess E – Shop

Produkt auswählen → Bestellung erstellen → Bestand reservieren oder abbuchen → Zahlung erfassen → Bestellung bearbeiten → Abholung oder Versand → Finanzübersicht aktualisieren

### Prozess F – Familie

Elternkonto erstellen → Kinder autorisiert verknüpfen → Kind auswählen → Trainingsplan anzeigen → Mitgliedschaft anzeigen → Zahlungen anzeigen → Wettkämpfe verwalten

### Prozess G – Graduierung

Training absolvieren → Fortschrittsdaten aktualisieren → Graduierungsvoraussetzungen prüfen → Trainer erhält Vorschlag → Trainer bestätigt → Graduierung dokumentieren → Mitgliederprofil aktualisieren

Vermeide redundante Datenspeicherung. Verwende bei Bedarf geeignete Services, Transaktionen oder Ereignisverarbeitung. Jeder Fachbereich benötigt eine eindeutige fachliche Datenquelle.

## 27. UX/UI-Designstandards

Die Anwendung muss hochwertig, professionell, modern und einfach bedienbar sein.

### Designprinzipien

- Mobile First, klare visuelle Hierarchie und konsistente Abstände
- Einheitliche Komponenten, gut lesbare Typografie, einheitliche Statusfarben und Icons
- Hochwertige Tabellen, verständliche Formulare und klare Handlungsaufforderungen
- Möglichst wenige Interaktionen für häufige Aufgaben
- Keine visuelle Überladung, unnötigen Dialoge, übertriebenen Animationen, willkürlichen Farbwechsel oder ungeprüften Designexperimente

Nutze die vorhandene Markenidentität.

### Standardkomponenten

Entwickle beziehungsweise vereinheitliche die folgenden Komponenten.

- Page Header, Action Bar, KPI Cards, Data Tables, Search Input und Filter Bar
- Status Badge, Tabs, Dropdowns, Dialogs, Drawers und Confirmation Dialogs
- Toast Notifications, Empty States, Loading States, Skeleton Loaders und Error States
- Pagination, Date Picker, Profile Header und File Upload
- Mobile Bottom Navigation und Desktop Sidebar

### Responsive Design

Teste mindestens die Bildschirmbreiten **320, 360, 390, 412, 768, 1024, 1280, 1440 und 1920 px**.

- Keine abgeschnittenen Inhalte oder ungewollten horizontalen Scrollbereiche
- Keine überlappenden Navigationselemente oder durch das Bottom-Dock verdeckten Buttons
- Berücksichtigung mobiler Safe Areas, gut erreichbare Touch-Ziele und funktionierende Bildschirmtastatur
- Sinnvolle mobile Tabellenansichten
- Bedienbarkeit mit Tastatur, sichtbare Fokuszustände, ausreichende Kontraste und zugängliche Formularbeschriftungen

Große Datentabellen dürfen gezielt horizontal scrollbar sein, wenn dies für die Excel-Ansicht sinnvoll ist.

## 28. Mehrsprachigkeit

Die gesamte Anwendung muss weiterhin Deutsch und Russisch unterstützen. Alle neuen Funktionen benötigen vollständige Übersetzungen.

Berücksichtige Navigation, Buttons, Formulare, Tabellen, Statusbezeichnungen, Fehlermeldungen, Bestätigungsdialoge, Benachrichtigungen, Dashboard, Statistiken, Mitglieder-Kabinett und öffentliche Website.

Vermeide hartcodierte UI-Texte. Verwende die vorhandene Übersetzungsarchitektur oder erweitere diese behutsam. Achte auf längere russische Texte und korrekte Darstellung kyrillischer Zeichen. Verwende lokalisierte Datums-, Zeit-, Zahlen- und Währungsformate. Bestehende Spracheinstellungen müssen erhalten bleiben.

## 29. Sicherheit und Datenschutz

Berücksichtige bei allen Änderungen folgende Anforderungen.

- Serverseitige Autorisierung, sichere Authentifizierung und sichere Sitzungsverwaltung
- Eingabevalidierung, sichere Datenbankabfragen und sichere Ausgabe nutzergenerierter Inhalte
- Schutz vertraulicher Dateien, sichere Upload-Verarbeitung und Begrenzung zulässiger Dateiformate und Dateigrößen
- Schutz personenbezogener Daten und besondere Zugriffsbeschränkungen für Minderjährige
- Sichere Verwaltung von Einladungs- und Einmal-Codes
- Schutz vor doppelter Verarbeitung und sichere Fehlerbehandlung
- Nachvollziehbare kritische Änderungen und keine sensiblen Daten in normalen Anwendungslogs

Protokolliere relevante Verwaltungsaktionen mit Zeitpunkt, ausführendem Benutzer, Aktion, betroffenem Datensatz, Ergebnis und erforderlicher Änderungsinformation. Speichere keine Passwörter, Tokens oder unnötigen personenbezogenen Informationen im Audit-Log.

Achte auf Datenminimierung. Neue sensible Datenfelder dürfen nur aufgenommen werden, wenn ihr betrieblicher Zweck und die zulässige Verarbeitung geklärt sind.

## 30. Performance und Skalierbarkeit

Optimiere die Anwendung für wachsende Mitgliederzahlen, Trainingshistorien und Turniere.

- Lazy Loading, modulares Laden großer Bereiche und Pagination
- Datenbankindizes, Vermeidung unnötiger Abfragen und N+1-Abfragen
- Debouncing bei Suchfeldern, optimierte Bildgrößen und sinnvolles Caching
- Minimierung unnötiger DOM-Aktualisierungen, saubere Event-Listener-Verwaltung und Vermeidung von Memory Leaks
- Effiziente Aktualisierung von Live-Daten

Nutze bei Performance-Optimierungen messbare Vorher-Nachher-Werte. Teste bei Bedarf mit synthetischen Testdaten in einer isolierten Testumgebung. Orientiere dich an 100, 1.000 und 10.000 Mitgliedern, mehrjähriger Trainingshistorie, 100.000 oder mehr Anwesenheitseinträgen und größeren Turnieren mit parallelen Wettkämpfen.

Verändere die technische Architektur nur, wenn der tatsächliche Bedarf und ein nachvollziehbarer Vorteil vorhanden sind.

## 31. Perspektivische SaaS-Fähigkeit

Bereite die Architektur langfristig auf mehrere Clubs, mehrere Standorte, getrennte Organisationsdaten, individuelles Branding, clubbezogene Einstellungen und Benutzerrollen, modulare Funktionsfreischaltung, unterschiedliche Abonnementmodelle, eigenständiges Club-Onboarding und zentrale Plattformverwaltung vor.

Vermeide neue fest einprogrammierte clubbezogene Werte. Berücksichtige die spätere Organisationszuordnung bei neuen Datenmodellen und Services. Die aktuelle Einzelclub-Anwendung muss weiterhin vollständig funktionsfähig bleiben.

Eine produktive Mandantenmigration darf erst nach eigenständiger Architekturprüfung, Datenisolationsprüfung und Freigabe erfolgen.

## 32. Automatisierte Tests und Qualitätssicherung

Verwende die bereits vorhandenen Testwerkzeuge. Ergänze geeignete Tests, wenn diese fehlen.

### Unit Tests

Statusberechnungen, Vertragslaufzeiten, Beitragsberechnungen, Zahlungszuordnung, Trainingsserien, Graduierungsregeln, Statistikberechnungen und Berechtigungslogik.

### Integrationstests

Registrierung, Anmeldung, Mitglied anlegen, Einladungen, Vertragsverwaltung, Training erstellen, QR-Check-in, manuelle Anwesenheit, Zahlungsbestätigung, Turnieranmeldung, Ergebniserfassung, Shop-Bestellung und Familienzugriff.

### End-to-End-Tests

Teste mindestens folgende Benutzerszenarien.

1. Owner meldet sich an und sieht das Dashboard.
2. Manager legt ein Mitglied an.
3. Trainer erstellt eine Trainingseinheit.
4. Mitglied checkt sich per QR-Code ein.
5. Doppelter Check-in erzeugt keine doppelte Anwesenheit.
6. Zahlung wird bestätigt.
7. Offener Beitrag wird korrekt aktualisiert.
8. Mitglied sieht ausschließlich eigene Daten.
9. Eltern sehen ausschließlich autorisierte Kinder.
10. Turnierteilnehmer meldet sich an.
11. Turnierergebnis erscheint in der Mitgliederakte.
12. Shop-Bestellung verändert den Bestand korrekt.
13. Artikel wird veröffentlicht.
14. Sprachwechsel DE/RU funktioniert.
15. Bottom-Dock-Konfiguration bleibt gespeichert.
16. Browser-Zurück-Navigation funktioniert.
17. Bestehende URLs bleiben erreichbar.
18. Unberechtigte Benutzer erhalten keinen Zugriff auf Finanzdaten.
19. Historische Daten bleiben nach Migrationen erhalten.
20. Öffentliche Seiten zeigen keine internen Informationen.

Nutze synthetische Testkonten und Testdaten. Keine Testzahlungen über reale Zahlungsdienste, keine echten E-Mails oder Push-Nachrichten und keine automatisierten Tests, die produktive Mitgliederdaten verändern.

## 33. Konkrete Implementierungsreihenfolge

Arbeite strikt nach Prioritäten.

### Phase 0 – Analyse und Absicherung · Kritisch

- [ ] Repository analysieren und Architektur dokumentieren.
- [ ] Funktionsinventar erstellen und Datenmodell dokumentieren.
- [ ] Abhängigkeiten erfassen und bestehende Tests ausführen.
- [ ] Ausgangszustand dokumentieren und Regressionstests vorbereiten.
- [ ] Migrationsstrategie erstellen.

### Phase 1 – Informationsarchitektur und Navigation · Kritisch

- [ ] Admin-Dashboard erstellen.
- [ ] Neue Hauptnavigation implementieren.
- [ ] Mobile Bottom-Navigation und Desktop-Sidebar optimieren.
- [ ] Bestehende Funktionen korrekt zuordnen und bestehende URLs erhalten.
- [ ] Übersetzungen ergänzen und einheitliche UI-Komponenten etablieren.

### Phase 2 – Fachliche und technische Entkopplung · Kritisch

- [ ] Mitgliederverwaltung strukturieren und zentrale Mitgliederakte implementieren.
- [ ] Finanzverwaltung aus Mitgliederverwaltung extrahieren.
- [ ] Trainingsverwaltung und Check-in strukturieren.
- [ ] Trainerverwaltung aus Einstellungen extrahieren.
- [ ] Einstellungen neu organisieren.
- [ ] Gemeinsame Services und Komponenten extrahieren.
- [ ] Rollen und Berechtigungen konsolidieren.

### Phase 3 – Operative Clubverwaltung · Sehr hoch

- [ ] Vertragsverwaltung erweitern.
- [ ] Probetraining implementieren.
- [ ] Familienverwaltung implementieren.
- [ ] Aufgabenverwaltung implementieren.
- [ ] Zahlungsübersicht erweitern und Mahnwesen vorbereiten.
- [ ] Kommunikationszentrum implementieren.
- [ ] Statistiken implementieren.

### Phase 4 – Mitglieder-App und sportliche Entwicklung · Hoch

- [ ] Mitglieder-Dashboard optimieren.
- [ ] Persönlichen Trainingsplan integrieren.
- [ ] Digitalen Mitgliedsausweis implementieren.
- [ ] Graduierungssystem und Fortschrittsanzeige implementieren.
- [ ] Wettkampfhistorie integrieren.
- [ ] Elternverwaltung integrieren.
- [ ] Persönliche Benachrichtigungen integrieren.

### Phase 5 – Turnier, Shop und modulübergreifende Prozesse · Hoch

- [ ] Turniermodul konsolidieren.
- [ ] Turnierergebnisse mit Mitgliederakten verbinden.
- [ ] Startgebühren mit Finanzen verknüpfen.
- [ ] Shop-Bestellungen mit Mitgliedern verbinden.
- [ ] Lagerbewegungen nachvollziehbar gestalten.
- [ ] Finanzdaten zusammenführen.
- [ ] Modulübergreifende Geschäftsprozesse testen.

### Phase 6 – Stabilisierung und Skalierbarkeit · Abschließend

- [ ] Performance optimieren.
- [ ] Vollständige Regressionstests durchführen.
- [ ] Responsive Design überprüfen.
- [ ] Fehler beheben und Übersetzungen überprüfen.
- [ ] Dokumentation vervollständigen.
- [ ] Architektur für mehrere Standorte vorbereiten.
- [ ] SaaS-Erweiterungsplan erstellen.

Arbeite jede Phase vollständig ab. Verschiebe notwendige Grundlagen wie Berechtigungsprüfungen, Datenintegrität und Tests nicht bis zum Projektende.

## 34. Feature-Flags und unfertige Funktionen

Neue Funktionen, die noch nicht vollständig einsatzbereit sind, müssen über geeignete Feature-Flags oder kompatible Mechanismen deaktivierbar sein.

Mögliche Feature-Flags sind `dashboard_v2`, `navigation_v2`, `member_profile_v2`, `finance_v2`, `training_v2`, `family_management`, `trial_training`, `graduation_system`, `communication_center`, `analytics` und `task_management`.

Verwende Feature-Flags dort, wo sie eine sichere schrittweise Einführung oder einen Rückfall auf die bestehende Funktion ermöglichen.

Keine dauerhaft sichtbaren funktionslosen Buttons, vorgetäuschten Funktionen, als abgeschlossen gekennzeichneten Platzhalter oder erfundenen Auswertungen. Externe Integrationen ohne verfügbare Zugangsdaten müssen klar als nicht konfiguriert erkennbar sein.

## 35. Abnahmekriterien – Definition of Done

Eine Funktion gilt erst als vollständig umgesetzt, wenn alle zutreffenden Kriterien erfüllt sind.

- [ ] Die Benutzeroberfläche ist implementiert.
- [ ] Die Geschäftslogik ist implementiert.
- [ ] Erforderliche Backend-Funktionen sind vorhanden.
- [ ] Die Daten werden persistent gespeichert und bleiben nach einem Neuladen erhalten.
- [ ] Berechtigungen werden korrekt geprüft.
- [ ] Eingaben werden validiert.
- [ ] Fehlerzustände werden behandelt.
- [ ] Ladezustände und Leerzustände sind vorhanden.
- [ ] Die Funktion ist mobil und auf dem Desktop bedienbar.
- [ ] Deutsch und Russisch werden vollständig unterstützt.
- [ ] Vorhandene Funktionen arbeiten weiterhin.
- [ ] Relevante Tests wurden erfolgreich durchgeführt.
- [ ] Es entstehen keine neuen relevanten Konsolenfehler.
- [ ] Die Dokumentation wurde aktualisiert.

Eine reine visuelle Implementierung ohne funktionierende Datenanbindung gilt nicht als abgeschlossen. Ein erfolgreicher Build allein gilt nicht als vollständiger Funktionsnachweis. Kennzeichne klar, was implementiert, getestet, ungetestet oder technisch blockiert ist.

## 36. Projektfortschritt und Dokumentation

Führe während der gesamten Arbeit `docs/PROGRESS.md` kontinuierlich fort. Nutze für jede Aufgabe einen der Statuswerte `TODO`, `IN_PROGRESS`, `IMPLEMENTED`, `TESTED`, `BLOCKED` oder `DONE`.

Dokumentiere pro Phase Ausgangssituation, Ziel, durchgeführte Änderungen, geänderte und neue Dateien, Datenbankänderungen, API-Änderungen, durchgeführte Tests, bekannte Einschränkungen, offene Aufgaben und nächsten Arbeitsschritt.

Erstelle zusätzlich folgende Dokumente.

- `docs/changelog.md`
- `docs/user-flows.md`
- `docs/testing-report.md`
- `docs/migration-guide.md`
- `docs/rollback-guide.md`
- `docs/future-roadmap.md`

Der Fortschritt muss so dokumentiert sein, dass eine neue Agentensitzung jederzeit ohne Informationsverlust weiterarbeiten kann. Wenn dein Kontextfenster oder deine Laufzeit an eine Grenze kommt, aktualisiere vorher die Fortschrittsdokumentation und hinterlasse eine präzise Übergabe mit den nächsten konkreten Aufgaben.

## 37. Abschlussbericht

Erstelle nach Abschluss einen vollständigen technischen und funktionalen Bericht.

1. Zusammenfassung der ursprünglichen Architektur
2. Zusammenfassung der neuen Architektur
3. Vollständige Liste aller bestehenden erhaltenen Funktionen
4. Vollständige Liste der neuen Funktionen
5. Vollständige Liste der geänderten Funktionen
6. Neue Navigationsstruktur
7. Neue Modulstruktur
8. Datenbankänderungen
9. Berechtigungsmatrix
10. Technische Verbesserungen
11. Performance-Ergebnisse
12. Ergebnisse der automatisierten Tests
13. Ergebnisse der manuellen UI-Tests
14. Browser- und Geräteabdeckung
15. Bekannte Fehler
16. Noch offene Aufgaben
17. Erforderliche externe Konfigurationen
18. Anleitung zur lokalen Ausführung
19. Anleitung zur kontrollierten Bereitstellung
20. Empfehlungen für die weitere Entwicklung

Erstelle eine Vorher-Nachher-Tabelle und eine vollständige Funktionsmatrix mit den Spalten Modul, Funktion, vorheriger Zustand, neuer Zustand, Implementierungsstatus, Teststatus und offene Punkte.

Falls visuelle Browserwerkzeuge verfügbar sind, erstelle Screenshots der wichtigsten neuen Ansichten für Desktop und Mobile. Verwende dafür ausschließlich geeignete Testdaten.

## 38. Entscheidungsfreiheit und Autonomie

Triff technische und gestalterische Detailentscheidungen eigenständig, sofern diese der beschriebenen Produktvision entsprechen, bestehende Funktionen erhalten, Bedienbarkeit und Wartbarkeit verbessern, Datenintegrität und Sicherheit gewährleisten, die bestehende Markenidentität respektieren und keine unnötige technische Komplexität erzeugen.

Wenn du eine bessere technische Lösung findest, prüfe sie objektiv anhand dieser Kriterien und dokumentiere die Entscheidung.

Bei widersprüchlichen Anforderungen gilt folgende Priorität.

1. Schutz bestehender Daten
2. Sicherheit und Zugriffskontrolle
3. Erhalt funktionierender Geschäftsprozesse
4. Funktionale Korrektheit
5. Benutzerfreundlichkeit
6. Wartbarkeit
7. Skalierbarkeit
8. Visuelle Optimierung

Stelle nur dann Rückfragen, wenn eine wesentliche fachliche Entscheidung, eine fehlende Berechtigung, ein fehlender Zugang oder ein tatsächliches Risiko für bestehende Daten die weitere Arbeit verhindert. Setze unabhängig davon alle anderen möglichen Arbeiten fort.

Vermeide unnötige Unterbrechungen. Beende die Arbeit nicht nach der Analyse oder nach der Erstellung eines Umsetzungskonzepts. Führe die tatsächliche Implementierung durch.

## 39. Startbefehl

Beginne jetzt mit der vollständigen Analyse des bestehenden Projekts.

Lies zuerst alle projektspezifischen Anweisungen, vorhandenen Dokumentationen und relevanten Konfigurationsdateien. Prüfe den aktuellen Git-Status und den tatsächlichen technischen Ausgangszustand.

Erstelle anschließend das vollständige Funktionsinventar und die Zielarchitektur. Sichere die bestehenden Geschäftsprozesse durch geeignete Tests ab.

Beginne danach unmittelbar mit der Umsetzung von Phase 1 und arbeite systematisch alle weiteren Phasen ab.

Arbeite mit dem Qualitätsanspruch eines professionellen Softwareteams, das eine langfristig wartbare und kommerziell einsetzbare Kampfsport-Clubmanagement-Plattform entwickelt.

Das Endergebnis soll funktional vollständig, konsistent, mobil optimiert, mehrsprachig, zuverlässig und nachvollziehbar getestet sein. Bestehende Funktionen müssen erhalten bleiben.

## Zusatz – Persistenter Arbeitsauftrag für Hermes Agent

Speichere diesen vollständigen Master-Prompt im Repository unter `docs/MASTER_PLAN.md`. Behandle ihn als langfristige Projektspezifikation.

Erstelle zusätzlich die folgenden Dateien, sofern sie noch nicht vorhanden sind.

- `docs/TASKS.md`
- `docs/PROGRESS.md`
- `docs/DECISIONS.md`
- `docs/KNOWN_ISSUES.md`
- `docs/HANDOVER.md`

Vermeide doppelte Fortschrittsdateien und verwende eine einheitliche Schreibweise der Dateinamen.

Zerlege sämtliche Anforderungen in konkrete, nummerierte, einzeln überprüfbare Arbeitspakete. Verwende eindeutige Aufgaben-IDs wie `AUDIT-001`, `NAV-001`, `DASH-001`, `MEM-001`, `TRAIN-001`, `FIN-001`, `TEAM-001`, `SHOP-001`, `TOUR-001`, `COM-001`, `STAT-001`, `SET-001`, `FAMILY-001`, `GRAD-001` und `QA-001`. Dokumentiere Abhängigkeiten zwischen den Aufgaben.

Lies bei jeder neuen Sitzung zuerst die folgenden Dokumente.

1. `docs/MASTER_PLAN.md`
2. `docs/TASKS.md`
3. `docs/PROGRESS.md`
4. `docs/HANDOVER.md`
5. `docs/KNOWN_ISSUES.md`

Prüfe danach den tatsächlichen Zustand des Quellcodes und gleiche diesen mit der Dokumentation ab. Setze die Arbeit beim nächsten noch offenen Arbeitspaket fort. Wiederhole keine bereits erfolgreich abgeschlossenen Arbeiten.

Aktualisiere die Dokumentation nach jedem abgeschlossenen Arbeitspaket. Arbeite so lange selbstständig weiter, bis sämtliche umsetzbaren Anforderungen implementiert und überprüft sind. Dokumentiere verbleibende externe Abhängigkeiten und notwendige Freigaben eindeutig.

**Beginne jetzt.**
