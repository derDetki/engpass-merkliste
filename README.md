# Engpass-Merkliste der Apotheke

Web-Engineering-Endabgabe (FH Salzburg, ITS, 4. Semester) – Otto Detki

Eine kleine Web-App für Apotheken: Sie zeigt die Lieferengpässe aus dem österreichischen
BASG-Vertriebseinschränkungsregister, lässt eigene Einträge anlegen, den Status ändern und löschen,
und zeigt eine Übersicht nach Status als Diagramm. Zugriff nur nach Anmeldung.

## Technik

- **Backend:** Node.js, Express 5, MongoDB (Datenbank `apotheke`)
- **Frontend:** Vue 3, Bootstrap 5, Chart.js (alle per CDN)
- **Sicherheit:** Registrierung/Login, Passwort-Hash mit SHA-256, Cookie-basiertes Session-Management (httpOnly, 1 Stunde)

## Voraussetzungen

- Node.js (getestet mit v26)
- MongoDB (getestet mit 7.0) lokal auf `mongodb://localhost:27017`
- Internet (für die CDN-Dateien und die BASG-Aktualisierung)

## Starten

```
npm install
mongod --config /opt/homebrew/etc/mongod.conf
npm start
```

`mongod` in einem eigenen Terminal laufen lassen. Danach im Browser: http://localhost:3000

Beim Start holt der Server automatisch die aktuellen BASG-Daten. Ist das BASG nicht erreichbar,
startet er trotzdem mit dem letzten Stand.

## Ordnerstruktur

```
index.js           Server: REST-API, Login, Cookie-Prüfung, BASG-Endpunkt
public/            ohne Login erreichbar: Login-Seite (index.html), Logo
private/           nur mit gültigem Cookie: App (app.html, scripts.js, styles.css)
extras/            nicht gefordertes Extra: BASG-Daten aktualisieren (eigenes Modul)
hilfsskripte/      nicht Teil der App: Erstimport der BASG-Daten, Befehls-Zettel
```

## REST-API

Alle Endpunkte unter `/api/engpaesse` und `/api/basg-aktualisieren` brauchen ein gültiges Cookie (sonst 401).

| Methode | Pfad | Beschreibung | Antwort |
|---|---|---|---|
| GET | `/api/engpaesse` | alle Einträge, optional `?status=...` | 200 |
| GET | `/api/engpaesse/:id` | ein Eintrag | 200 / 404 |
| POST | `/api/engpaesse` | neuen Eintrag anlegen | 201 |
| PUT | `/api/engpaesse/:id` | Status ändern | 200 / 404 |
| DELETE | `/api/engpaesse/:id` | Eintrag löschen | 200 / 404 |
| POST | `/api/registrieren` | Benutzer anlegen | 201 / 409 |
| POST | `/api/login` | anmelden | 200 / 401 |
| POST | `/api/logout` | abmelden | 200 |
| POST | `/api/basg-aktualisieren` | BASG-Daten neu laden (Extra) | 200 / 502 |

## Usability und Barrierefreiheit

Think-Aloud-Test mit 7 Aufgaben (ISO 9241-110) und Prüfung mit axe sowie Tastatur-Test.
Daraus umgesetzt: Link zurück zum Login, sichtbare und farblich getrennte Meldungen,
markierter aktiver Filter, Suchfeld, besserer Kontrast, korrekte Überschriften-Reihenfolge,
benanntes Details-Fenster und `<main>`-Bereich auf der Login-Seite.

## Datenquelle

BASG – Bundesamt für Sicherheit im Gesundheitswesen, Vertriebseinschränkungen (XML-Export):
https://webservices.basg.gv.at/medicineshortage/export/v1/download

## Hinweise

- **KI-Unterstützung:** Bei der Entwicklung habe ich KI (Claude) als Lernhilfe genutzt.
  Der Code wurde Schritt für Schritt gemeinsam erarbeitet, an den Kursunterlagen ausgerichtet
  und von mir nachvollzogen. Auch der Usability-Test wurde mit KI als Testperson durchgeführt.
- **Logo:** Das Apotheken-Logo ist ein Zeichen der Österreichischen Apothekerkammer
  und wird hier nur zu Lehrzwecken verwendet.