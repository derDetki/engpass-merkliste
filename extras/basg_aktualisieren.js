//#region BASG aktualisieren – eigenes Modul (Schritt7, Extra)
// ==========================================================
// EXTRA (nicht verlangt): Aktuelle BASG-Daten in MongoDB übernehmen
// ----------------------------------------------------------
// Eigenes Modul (wie LB01-1.pdf, Task 4 "Module in Node.js"):
// Die Logik steht hier, index.js ruft nur die Funktion auf.
// Gleiche Umwandlung wie in hilfsskripte/xml_umwandeln.js.
// ==========================================================


// ==========================================================
// MODULE LADEN
// ==========================================================
const { XMLParser } = require('fast-xml-parser'); // XML in JavaScript-Objekte umwandeln


// ==========================================================
// ADRESSE DER BASG-DATEN (öffentlich, ohne Login)
// ==========================================================
const basgAdresse = 'https://webservices.basg.gv.at/medicineshortage/export/v1/download';


// ==========================================================
// HILFSFUNKTION: BASG-XML IN UNSERE EINTRÄGE UMWANDELN
// ==========================================================
function basgXmlUmwandeln(xmlText) {
    // Attribute (z. B. PZN="...") mitlesen, ohne Zeichen davor
    const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: ''
    });

    const xmlObjekt = parser.parse(xmlText);
    const packungsListe = xmlObjekt.VEASP.Packungen.Packung; // <VEASP> -> <Packungen> -> viele <Packung>

    const engpassListe = [];

    // Jede Packung durchgehen und nur unsere 8 Felder übernehmen
    for (let i = 0; i < packungsListe.length; i++) {
        const packung = packungsListe[i];

        const eintrag = {
            pzn: packung.PZN,
            bezeichnung: packung.Bezeichnung_Arzneispezialitaet,
            status: packung.Status,
            darreichungsform: packung.Darreichungsform,
            wirkstoffe: packung.Wirkstoffe,
            grund: packung.Grund,
            beginn: packung.Beginn_Vertriebseinschraenkung,
            herkunft: 'BASG' // stammt vom BASG
        };

        engpassListe.push(eintrag);
    }

    return engpassListe;
}


// ==========================================================
// HAUPTFUNKTION: BASG-DATEN AKTUALISIEREN
// ==========================================================
// engpassCollection = die MongoDB-Collection, die index.js mitgibt
// Ersetzt NUR Einträge mit herkunft "BASG" – eigene Einträge bleiben erhalten
// Gibt die Anzahl der neuen BASG-Einträge zurück
async function basgAktualisieren(engpassCollection) {
    // 1. Aktuelle XML-Datei vom BASG holen (fetch gibt es auch in Node, wie in 21 fetch.js)
    const antwort = await fetch(basgAdresse);
    if (!antwort.ok) {
        throw new Error('BASG antwortet mit Status ' + antwort.status);
    }
    const xmlText = await antwort.text(); // XML ist Text, nicht JSON

    // 2. In unsere Einträge umwandeln
    const neueListe = basgXmlUmwandeln(xmlText);

    // 3. Erst JETZT (wenn alles geklappt hat) alte BASG-Einträge löschen und neue speichern
    await engpassCollection.deleteMany({ herkunft: 'BASG' });
    await engpassCollection.insertMany(neueListe);

    return neueListe.length;
}


// ==========================================================
// EXPORT: diese Funktion kann index.js mit require() benutzen
// ==========================================================
module.exports = { basgAktualisieren };

//#endregion Schritt 7