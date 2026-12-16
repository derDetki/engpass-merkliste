// ==========================================================
// HILFSSKRIPT: BASG-XML in JSON umwandeln
// ----------------------------------------------------------
// Dieses Skript ist NICHT Teil der Web-App.
// Es wird nur EINMAL ausgeführt, um die Rohdaten vom BASG
// (XML) in eine JSON-Datei umzuwandeln.
// Die JSON-Datei importieren wir danach mit MongoDB Compass.
//
// Aufruf (im Ordner "Projekt"):
//   node hilfsskripte/xml_umwandeln.js
// ==========================================================


// ==========================================================
// 1. BENÖTIGTE MODULE LADEN
// ==========================================================

// "fs" (File System) ist bei Node schon eingebaut.
// Damit können wir Dateien lesen und schreiben.
const fs = require('fs');

// "fast-xml-parser" haben wir mit npm installiert.
// Daraus brauchen wir den "XMLParser", der XML-Text in
// normale JavaScript-Objekte umwandelt.
const { XMLParser } = require('fast-xml-parser');


// ==========================================================
// 2. DATEINAMEN FESTLEGEN
// ==========================================================

// Hier liegt die heruntergeladene BASG-Datei
const eingabeDatei = 'hilfsskripte/basg_engpaesse.xml';

// Hier wird das Ergebnis gespeichert
const ausgabeDatei = 'hilfsskripte/basg_engpaesse.json';


// ==========================================================
// 3. XML-DATEI EINLESEN
// ==========================================================

// Die ganze Datei als Text einlesen.
// 'utf8' sorgt dafür, dass Umlaute (ä, ö, ü) richtig ankommen.
const xmlText = fs.readFileSync(eingabeDatei, 'utf8');


// ==========================================================
// 4. XML IN EIN JAVASCRIPT-OBJEKT UMWANDELN
// ==========================================================

// Einstellungen für den Parser:
// - ignoreAttributes: false
//     -> Attribute wie PZN="2475397" sollen NICHT ignoriert werden
// - attributeNamePrefix: ''
//     -> Attribute bekommen kein Zeichen davor,
//        also einfach "PZN" statt "@_PZN"
const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: ''
});

// Jetzt wird der XML-Text umgewandelt
const xmlObjekt = parser.parse(xmlText);

// Aufbau der BASG-Datei:  <VEASP> -> <Packungen> -> viele <Packung>
// Wir holen uns die Liste aller Packungen
const packungsListe = xmlObjekt.VEASP.Packungen.Packung;

console.log('Gefundene Packungen in der XML-Datei: ' + packungsListe.length);


// ==========================================================
// 5. NUR DIE BENÖTIGTEN FELDER ÜBERNEHMEN
// ==========================================================

// Hier sammeln wir die fertigen Einträge für unsere Datenbank
const engpassListe = [];

// Mit einer einfachen for-Schleife gehen wir jede Packung durch
for (let i = 0; i < packungsListe.length; i++) {

    // Die aktuelle Packung aus der Liste holen
    const packung = packungsListe[i];

    // Einen neuen Eintrag mit unseren 8 Feldern bauen
    const eintrag = {
        pzn: packung.PZN,                                    // Attribut im <Packung>-Tag
        bezeichnung: packung.Bezeichnung_Arzneispezialitaet,
        status: packung.Status,
        darreichungsform: packung.Darreichungsform,
        wirkstoffe: packung.Wirkstoffe,
        grund: packung.Grund,
        beginn: packung.Beginn_Vertriebseinschraenkung,      // Attribut im <Packung>-Tag
        herkunft: 'BASG'                                     // fester Wert: stammt vom BASG
    };

    // Den fertigen Eintrag an unsere Liste anhängen
    engpassListe.push(eintrag);
}


// ==========================================================
// 6. ERGEBNIS ALS JSON-DATEI SPEICHERN
// ==========================================================

// JSON.stringify wandelt die Liste in JSON-Text um.
// Die "2" sorgt für Einrückung, damit die Datei gut lesbar ist.
const jsonText = JSON.stringify(engpassListe, null, 2);

// Den JSON-Text in die Ausgabedatei schreiben
fs.writeFileSync(ausgabeDatei, jsonText, 'utf8');

console.log('Fertig! ' + engpassListe.length + ' Einträge gespeichert in: ' + ausgabeDatei);