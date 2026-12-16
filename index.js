//#region Server (Schritt2)
// ==========================================================
// MODULE LADEN
// ==========================================================
const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb'); // Verbindung zu MongoDB + ObjectId für die _id
const cookieParser = require('cookie-parser'); // NEU: Cookies lesen (wie in lb05/server.js)
const crypto = require('crypto');              // NEU: bei Node eingebaut, für SHA-256
const { basgAktualisieren } = require('./extras/basg_aktualisieren'); // NEU hierher verschoben: Extra-Modul (Schritt 7), wird beim Start UND vom Endpunkt benutzt
// ==========================================================
// SERVER EINRICHTEN
// ==========================================================
const app = express(); // Die Express-App erstellen
const port = 3000;


// ==========================================================
// DATENBANK EINRICHTEN
// ==========================================================
const datenbankAdresse = 'mongodb://localhost:27017'; // Standard-Port von MongoDB
const client = new MongoClient(datenbankAdresse);    // Verbindungs-Objekt zur Datenbank

// Hier merken wir uns die Collection "engpaesse",
// damit später alle API-Endpunkte darauf zugreifen können
let engpassCollection;
let benutzerCollection; // NEU: Collection "benutzer" für Login/Registrierung
// ==========================================================
// NEU: JSON-DATEN EMPFANGEN
// ==========================================================
// Damit Express Daten im JSON-Format lesen kann (für POST und PUT)
// Danach stehen die Daten in req.body (wie in lb05/server.js)
app.use(express.json());
app.use(cookieParser()); // NEU: danach stehen Cookies in req.cookies (wie in lb05/server.js)

// ==========================================================
// STATISCHE DATEIEN AUSLIEFERN (Ordner "public")
// ==========================================================
// Alles im Ordner "public" (index.html, styles.css, scripts.js)
// wird direkt an den Browser geschickt.
// __dirname = der Ordner, in dem diese Datei (index.js) liegt
app.use(express.static(path.join(__dirname, 'public')));


// ==========================================================
// DATENBANK VERBINDEN + SERVER STARTEN
// ==========================================================
// "async" = in dieser Funktion dürfen wir mit "await" warten,
// bis etwas fertig ist (z. B. die Verbindung zur Datenbank)
async function serverStarten() {
    try {
        await client.connect(); // Mit MongoDB verbinden und warten
        console.log('Erfolgreich mit MongoDB verbunden!');

        // Datenbank "apotheke" und Collection "engpaesse" auswählen
        const datenbank = client.db('apotheke');
        engpassCollection = datenbank.collection('engpaesse');
                benutzerCollection = datenbank.collection('benutzer'); // NEU: wird beim ersten Speichern automatisch angelegt
        
        // NEU (Extra): beim Start automatisch die aktuellen BASG-Daten holen
        // Ohne Internet startet der Server trotzdem – dann bleiben die alten Daten (wie beim Knopf)
        try {
            const neueAnzahl = await basgAktualisieren(engpassCollection); // gleiche Funktion wie der Knopf in der App
            console.log('BASG-Daten beim Start aktualisiert: ' + neueAnzahl + ' Einträge vom BASG');
        } catch (fehler) {

            console.log('BASG-Aktualisierung beim Start nicht möglich – alte Daten bleiben erhalten');
            console.log('Grund: ' + fehler.message); // NEU: genaue Fehlermeldung anzeigen        
            }
        
                // Kontrolle: Wie viele Einträge sind in der Collection?
        const anzahl = await engpassCollection.countDocuments();
        console.log('Anzahl Einträge in "engpaesse": ' + anzahl);

        // Erst wenn die Datenbank bereit ist, startet der Webserver
        // Der Server "hört" ab jetzt auf Anfragen an Port 3000
        app.listen(port, function () {
            console.log('Server gestartet: http://localhost:' + port);
        });

    } catch (fehler) {
        // Falls etwas schiefgeht (z. B. MongoDB läuft nicht)
        console.error('Fehler beim Verbinden mit MongoDB:', fehler);
    }
}

serverStarten(); // Alles starten

//#endregion Schritt 2




//#region API (Schritt3)
// ==========================================================
// API: ALLE EINTRÄGE LESEN (GET) – optional mit Filter
// ==========================================================
// Aufruf ohne Filter: GET /api/engpaesse
// Aufruf mit Filter:  GET /api/engpaesse?status=verfügbar   (Query-Parameter)
app.get('/api/engpaesse', checkCookie, async function (req, res) {
    let suchFilter = {}; // leerer Filter = alle Einträge

    // NEU: Wenn ein Status in der URL steht, nur nach diesem suchen
    if (req.query.status) {
        suchFilter.status = req.query.status; // z. B. { status: "verfügbar" }
    }

    const liste = await engpassCollection.find(suchFilter).toArray(); // passende Dokumente holen
    res.json(liste); // als JSON an den Browser zurückschicken
});


// ==========================================================
// API: EINEN EINTRAG LESEN (GET) – über die _id
// ==========================================================
// Aufruf: GET /api/engpaesse/6b0585071f7ef8dbb5f9781d   (Pfad-Parameter)
app.get('/api/engpaesse/:id', checkCookie, async function (req, res) {
    const id = new ObjectId(req.params.id); // Text aus der URL in eine MongoDB-ObjectId umwandeln
    const eintrag = await engpassCollection.findOne({ _id: id }); // genau einen Eintrag suchen

    // Falls nichts gefunden wurde: Fehler 404 "Nicht gefunden"
    if (!eintrag) {
        return res.status(404).json({ fehler: 'Eintrag nicht gefunden' });
    }

    res.json(eintrag); // gefundenen Eintrag zurückschicken
});



// ==========================================================
// API: NEUEN EINTRAG ANLEGEN (POST)
// ==========================================================
// Aufruf: POST /api/engpaesse   (Daten als JSON im Body)
app.post('/api/engpaesse', checkCookie, async function (req, res) {
    // Neuen Eintrag aus den gesendeten Daten (req.body) zusammenbauen
    const neuerEintrag = {
        pzn: req.body.pzn,
        bezeichnung: req.body.bezeichnung,
        status: req.body.status,
        darreichungsform: req.body.darreichungsform,
        wirkstoffe: req.body.wirkstoffe,
        grund: req.body.grund,
        beginn: req.body.beginn,
        herkunft: 'eigen' // selbst angelegt, nicht vom BASG
    };

    await engpassCollection.insertOne(neuerEintrag); // in MongoDB speichern (MongoDB ergänzt die _id)
    res.status(201).json(neuerEintrag); // 201 = "Created" (wie in 16 restfulWebserver.js)
});


// ==========================================================
// API: STATUS EINES EINTRAGS ÄNDERN (PUT)
// ==========================================================
// Aufruf: PUT /api/engpaesse/<id>   (neuer Status als JSON im Body)
app.put('/api/engpaesse/:id', checkCookie, async function (req, res) {
    const id = new ObjectId(req.params.id); // _id aus der URL umwandeln

    // Nur das Feld "status" ändern ($set = nur dieses Feld überschreiben)
    const ergebnis = await engpassCollection.updateOne(
        { _id: id },                              // WELCHER Eintrag
        { $set: { status: req.body.status } }     // WAS wird geändert
    );

    // matchedCount = wie viele Einträge mit dieser _id gefunden wurden
    if (ergebnis.matchedCount === 0) {
        return res.status(404).json({ fehler: 'Eintrag nicht gefunden' });
    }

    const geaenderterEintrag = await engpassCollection.findOne({ _id: id }); // geänderten Eintrag neu holen
    res.status(200).json(geaenderterEintrag); // 200 = "OK" (wie in 16 restfulWebserver.js)
});


// ==========================================================
// API: EINTRAG LÖSCHEN (DELETE)
// ==========================================================
// Aufruf: DELETE /api/engpaesse/<id>
app.delete('/api/engpaesse/:id', checkCookie, async function (req, res) {
    const id = new ObjectId(req.params.id); // _id aus der URL umwandeln

    const ergebnis = await engpassCollection.deleteOne({ _id: id }); // genau einen Eintrag löschen

    // deletedCount = wie viele Einträge gelöscht wurden
    if (ergebnis.deletedCount === 0) {
        return res.status(404).json({ fehler: 'Eintrag nicht gefunden' });
    }

    res.status(200).json({ nachricht: 'Eintrag gelöscht' }); // 200 = "OK"
});

//#endregion Schritt 3




//#region Login (Schritt6)
// ==========================================================
// HILFSFUNKTION: PASSWORT HASHEN (SHA-256)
// ==========================================================
// Aus dem Passwort wird ein Hash (lange Zeichenkette). Gespeichert wird NUR der Hash, nie das Passwort.
function passwortHashen(passwort) {
    return crypto.createHash('sha256').update(passwort).digest('hex');
}

// ==========================================================
// MIDDLEWARE: COOKIE PRÜFEN (wie in lb05/server.js)
// ==========================================================
// Läuft VOR jedem geschützten Endpunkt. Nur mit gültigem Cookie geht es weiter (next).
async function checkCookie(req, res, next) {
    const cookieWert = req.cookies.auth; // Wert des Cookies "auth" (= _id des Benutzers)

    // Kein Cookie oder kein gültiges _id-Format: gesperrt
        if (!cookieWert || !ObjectId.isValid(cookieWert)) {
        return res.status(401).send('Nicht angemeldet. <a href="/">Zur Anmeldung</a>'); // NEU: Link zurück zum Login (Usability: keine Sackgasse)
    }
    // Gibt es einen Benutzer mit dieser _id?
    const benutzer = await benutzerCollection.findOne({ _id: new ObjectId(cookieWert) });
    if (!benutzer) {
                return res.status(401).send('Nicht angemeldet. <a href="/">Zur Anmeldung</a>'); // NEU: Link zurück zum Login (Usability: keine Sackgasse)
    }

    next(); // alles in Ordnung: weiter zum eigentlichen Endpunkt
}

// ==========================================================
// API: REGISTRIEREN (POST)
// ==========================================================
// Aufruf: POST /api/registrieren   (name + passwort als JSON im Body)
app.post('/api/registrieren', async function (req, res) {
    const name = req.body.name;
    const passwort = req.body.passwort;

    // Gibt es diesen Namen schon? Dann nicht nochmal anlegen
    const vorhanden = await benutzerCollection.findOne({ name: name });
    if (vorhanden) {
        return res.status(409).json({ fehler: 'Name ist schon vergeben' }); // 409 = Konflikt
    }

    // Neuen Benutzer mit Passwort-Hash speichern
    const ergebnis = await benutzerCollection.insertOne({
        name: name,
        passwortHash: passwortHashen(passwort)
    });

    // Cookie "auth" mit der _id setzen (wie in lb05/server.js)
    // httpOnly = JavaScript im Browser kann das Cookie nicht lesen, maxAge = 1 Stunde gültig
    res.cookie('auth', ergebnis.insertedId.toString(), { httpOnly: true, maxAge: 60 * 60 * 1000 });
    res.status(201).json({ name: name });
});


// ==========================================================
// API: ANMELDEN (POST)
// ==========================================================
// Aufruf: POST /api/login   (name + passwort als JSON im Body)
app.post('/api/login', async function (req, res) {
    // Benutzer mit diesem Namen UND diesem Passwort-Hash suchen
    const benutzer = await benutzerCollection.findOne({
        name: req.body.name,
        passwortHash: passwortHashen(req.body.passwort)
    });

    // Nicht gefunden: Name oder Passwort falsch
    if (!benutzer) {
        return res.status(401).json({ fehler: 'Name oder Passwort falsch' }); // 401 = nicht berechtigt
    }

    // Gefunden: Cookie mit seiner _id setzen
    res.cookie('auth', benutzer._id.toString(), { httpOnly: true, maxAge: 60 * 60 * 1000 });
    res.status(200).json({ name: benutzer.name });
});


// ==========================================================
// API: ABMELDEN (POST)
// ==========================================================
// Aufruf: POST /api/logout   → Cookie wird gelöscht
app.post('/api/logout', function (req, res) {
    res.clearCookie('auth');                        // Cookie "auth" im Browser löschen
    res.status(200).json({ nachricht: 'Abgemeldet' });
});

// ==========================================================
// GESCHÜTZTE DATEIEN AUSLIEFERN (Ordner "private")
// ==========================================================
// Die App (app.html, scripts.js, styles.css) gibt es nur mit gültigem Cookie
// Zuerst läuft checkCookie, erst danach werden die Dateien geschickt (wie in lb05/server.js)
app.use(checkCookie, express.static(path.join(__dirname, 'private')));

//#endregion Schritt 6





//#region BASG aktualisieren (Schritt7, Extra)
// ==========================================================
// EXTRA: BASG-DATEN AKTUALISIEREN (Logik im eigenen Modul extras/basg_aktualisieren.js)
// ==========================================================

// Aufruf: POST /api/basg-aktualisieren   (geschützt mit checkCookie)
app.post('/api/basg-aktualisieren', checkCookie, async function (req, res) {
    try {
        const anzahl = await basgAktualisieren(engpassCollection); // Funktion aus dem Modul aufrufen
        res.status(200).json({ anzahl: anzahl });
    } catch (fehler) {
        // z. B. kein Internet: alte Daten bleiben unverändert (siehe Modul)
        console.error('Fehler beim BASG-Aktualisieren:', fehler);
        res.status(502).json({ fehler: 'BASG-Daten konnten nicht geladen werden' }); // 502 = Fehler bei fremdem Server
    }
});

//#endregion Schritt 7