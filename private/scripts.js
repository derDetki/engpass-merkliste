//#region Frontend (Schritt4)
// ==========================================================
// VUE STARTEN
// ==========================================================
const { createApp, ref, onMounted } = Vue; // benötigte Funktionen aus Vue holen

createApp({
    setup() {
        const titel = ref('Engpass-Merkliste der Apotheke'); // reaktive Variable (wie in boilerplate.html)

        // ==========================================================
        // NEU: FILTER (für die Navbar)
        // ==========================================================
        // Die 4 Status-Werte aus den BASG-Daten (für die Filter-Knöpfe)
        const statusListe = ['Nicht verfügbar', 'eingeschränkt verfügbar', 'verfügbar', 'verfügbar gemäß §4 (1)'];
        const gewaehlterStatus = ref(''); // leer = kein Filter = alle anzeigen

        // Wird beim Klick auf einen Filter-Knopf aufgerufen
        function filterSetzen(status) {
            gewaehlterStatus.value = status; // gewählten Status merken
            datenLaden();                    // Daten mit diesem Filter neu laden
        }

        // ==========================================================
        // DATEN VON DER API LADEN (fetch)
        // ==========================================================
        const engpassListe = ref([]); // hier landen alle Einträge (am Anfang leer)

        async function datenLaden() {
            let adresse = '/api/engpaesse'; // ohne Filter: alle Einträge

            // NEU: Wenn ein Filter gewählt ist, Query-Parameter anhängen
            if (gewaehlterStatus.value !== '') {
                // encodeURIComponent macht Leerzeichen, Umlaute und § "URL-tauglich"
                adresse = adresse + '?status=' + encodeURIComponent(gewaehlterStatus.value);
            }

            const antwort = await fetch(adresse);       // GET-Anfrage an unsere eigene API
            engpassListe.value = await antwort.json();  // Antwort in JSON umwandeln und speichern
        }

        // Sobald die Seite fertig aufgebaut ist: Daten laden

        onMounted(function () {
            datenLaden();
            diagrammAktualisieren(); // NEU: Diagramm beim Start zeichnen
        });

        // ==========================================================
        // NEU (Usability): SUCHE nach Bezeichnung
        // ==========================================================
        const suchbegriff = ref(''); // Text aus dem Suchfeld (mit v-model verbunden)

        // Gibt nur die Einträge zurück, deren Bezeichnung den Suchbegriff enthält
        function gefilterteListe() {
            // Kein Suchbegriff: einfach alle (geladenen) Einträge zeigen
            if (suchbegriff.value === '') {
                return engpassListe.value;
            }

            const ergebnis = [];                            // hier sammeln wir die Treffer
            const suche = suchbegriff.value.toLowerCase();  // klein schreiben → Groß/Klein egal

            // Jeden Eintrag durchgehen (wie beim Zählen im Diagramm)
            for (let i = 0; i < engpassListe.value.length; i++) {
                let bezeichnung = engpassListe.value[i].bezeichnung; // Bezeichnung dieses Eintrags
                if (!bezeichnung) {
                    bezeichnung = ''; // falls ein Eintrag keine Bezeichnung hat
                }

                // includes = "kommt der Suchtext irgendwo darin vor?"
                if (bezeichnung.toLowerCase().includes(suche)) {
                    ergebnis.push(engpassListe.value[i]); // Treffer zur Ergebnis-Liste hinzufügen
                }
            }

            return ergebnis;
        }

        // ==========================================================
        // DETAILS EINES EINTRAGS LADEN (für das Modal)
        // ==========================================================
        const ausgewaehlterEintrag = ref(null); // der Eintrag, der im Modal angezeigt wird
        const neuerStatus = ref('');            // NEU: Auswahl im Modal für "Status ändern"

        async function detailsLaden(id) {
            ausgewaehlterEintrag.value = null;                  // altes Ergebnis leeren
            const antwort = await fetch('/api/engpaesse/' + id); // GET mit Pfad-Parameter
            ausgewaehlterEintrag.value = await antwort.json();   // Ergebnis speichern
            neuerStatus.value = ausgewaehlterEintrag.value.status; // NEU: Auswahl mit aktuellem Status vorbelegen
        }



        // ==========================================================
        // NEU: NEUEN EINTRAG ANLEGEN (Formular → POST)
        // ==========================================================
        // Formulardaten (mit v-model an die Eingabefelder gebunden, wie in lb05/login.html)
        const neuerEintrag = ref({
            pzn: '', bezeichnung: '', status: 'Nicht verfügbar',
            darreichungsform: '', wirkstoffe: '', grund: '', beginn: ''
        });
        const meldung = ref(''); // Erfolgsmeldung nach dem Speichern
        const fehlermeldung = ref(''); // NEU: Fehlermeldung (wird rot angezeigt, wie auf der Login-Seite)
                async function eintragAnlegen() {
            meldung.value = '';       // NEU: alte Meldungen leeren
            fehlermeldung.value = ''; // NEU

            // Daten als JSON per POST an unsere API schicken (wie in lb05/login.html)
            const antwort = await fetch('/api/engpaesse', { // NEU: Antwort merken
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(neuerEintrag.value)
            });

            // NEU: hat es geklappt? (antwort.ok = Statuscode 200–299)
            if (antwort.ok) {
                meldung.value = 'Eintrag "' + neuerEintrag.value.bezeichnung + '" wurde angelegt.';

                // Formular wieder leeren (nur bei Erfolg, sonst sind die Eingaben weg)
                neuerEintrag.value = {
                    pzn: '', bezeichnung: '', status: 'Nicht verfügbar',
                    darreichungsform: '', wirkstoffe: '', grund: '', beginn: ''
                };
            } else {
                fehlermeldung.value = 'Eintrag konnte nicht angelegt werden (Fehler ' + antwort.status + '). Eventuell neu anmelden.';
            }

            datenLaden(); // Liste neu laden, damit der neue Eintrag erscheint
            diagrammAktualisieren(); // Balken neu zählen
        }

        // ==========================================================
        // NEU: STATUS ÄNDERN (Modal → PUT)
        // ==========================================================
                async function statusAendern() {
            const id = ausgewaehlterEintrag.value._id;
            meldung.value = '';       // NEU: alte Meldungen leeren
            fehlermeldung.value = ''; // NEU

            const antwort = await fetch('/api/engpaesse/' + id, { // NEU: Antwort merken
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: neuerStatus.value }) // nur den Status schicken
            });

            // NEU: Erfolg grün, Fehler rot
            if (antwort.ok) {
                meldung.value = 'Status von "' + ausgewaehlterEintrag.value.bezeichnung + '" geändert auf "' + neuerStatus.value + '".';
            } else {
                fehlermeldung.value = 'Status konnte nicht geändert werden (Fehler ' + antwort.status + '). Eventuell neu anmelden.';
            }

            detailsLaden(id); // Modal mit neuem Stand anzeigen
            datenLaden();     // Liste neu laden
            diagrammAktualisieren(); // Balken neu zählen
        }

        // ==========================================================
        // NEU: EINTRAG LÖSCHEN (Modal → DELETE)
        // ==========================================================
                async function eintragLoeschen() {
            // Sicherheitsabfrage: bei "Abbrechen" passiert nichts
            if (!confirm('Eintrag "' + ausgewaehlterEintrag.value.bezeichnung + '" wirklich löschen?')) {
                return;
            }
            meldung.value = '';       // NEU: alte Meldungen leeren
            fehlermeldung.value = ''; // NEU

            const antwort = await fetch('/api/engpaesse/' + ausgewaehlterEintrag.value._id, { // NEU: Antwort merken
                method: 'DELETE'
            });

            // NEU: Erfolg grün, Fehler rot
            if (antwort.ok) {
                meldung.value = 'Eintrag "' + ausgewaehlterEintrag.value.bezeichnung + '" wurde gelöscht.';
            } else {
                fehlermeldung.value = 'Eintrag konnte nicht gelöscht werden (Fehler ' + antwort.status + '). Eventuell neu anmelden.';
            }

            datenLaden(); // Liste neu laden
            diagrammAktualisieren(); // Balken neu zählen
        }


        // ==========================================================
        // NEU: DIAGRAMM (Chart.js) – Anzahl Einträge pro Status
        // ==========================================================
        const diagrammCanvas = ref(null); // Verweis auf das <canvas> im HTML (wie in boilerplate-chartjs.html)
        let diagramm = null;              // das Chart-Objekt (am Anfang noch keins)

        async function diagrammAktualisieren() {
            // Immer ALLE Einträge holen (unabhängig vom Filter oben)
            const antwort = await fetch('/api/engpaesse');
            const alleEintraege = await antwort.json();

            // Zähler: eine Zahl pro Status, gleiche Reihenfolge wie statusListe
            const anzahlProStatus = [0, 0, 0, 0];

            // Jeden Eintrag durchgehen und beim passenden Status +1 zählen
            for (let i = 0; i < alleEintraege.length; i++) {
                for (let j = 0; j < statusListe.length; j++) {
                    if (alleEintraege[i].status === statusListe[j]) {
                        anzahlProStatus[j] = anzahlProStatus[j] + 1;
                    }
                }
            }

            if (diagramm === null) {
                // Erstes Mal: Diagramm neu erstellen (wie in boilerplate-chartjs.html)
                diagramm = new Chart(diagrammCanvas.value, {
                    type: 'bar',
                    data: {
                        labels: statusListe, // Beschriftung der Balken
                        datasets: [{
                            label: 'Anzahl Einträge',
                            data: anzahlProStatus,             // Höhe der Balken
                            backgroundColor: 'rgb(13, 110, 253)' // einfaches, volles Bootstrap-Blau (wie die Knöpfe)
                        }]
                    },
                    options: {
                        maintainAspectRatio: false, // NEU: kein festes Seitenverhältnis → Höhe kommt aus styles.css
                        scales: {
                            x: { title: { display: true, text: 'Status' } },                          // Achsentitel unten
                            y: { beginAtZero: true, title: { display: true, text: 'Anzahl Einträge' } } // Achsentitel links, beginnt bei 0
                        }
                    }
                });


            } else {
                // Diagramm gibt es schon: nur die Zahlen tauschen und neu zeichnen
                diagramm.data.datasets[0].data = anzahlProStatus;
                diagramm.update();
            }
        }


        // ==========================================================
        // NEU: ABMELDEN (Schritt 6)
        // ==========================================================
        async function abmelden() {
            await fetch('/api/logout', { method: 'POST' }); // Server löscht das Cookie
            window.location.href = '/';                     // zurück zur Login-Seite
        }



        // ==========================================================
        // NEU: BASG-DATEN AKTUALISIEREN (Schritt 7, Extra)
        // ==========================================================
                async function basgAktualisieren() {
            // Sicherheitsabfrage: alle BASG-Einträge werden ersetzt
            if (!confirm('Alle BASG-Einträge durch den aktuellen Stand ersetzen? Eigene Einträge bleiben erhalten.')) {
                return;
            }
            fehlermeldung.value = ''; // NEU: alte Fehlermeldung leeren
            meldung.value = 'BASG-Daten werden geladen ...';

            const antwort = await fetch('/api/basg-aktualisieren', { method: 'POST' });

            if (antwort.ok) {
                const daten = await antwort.json(); // NEU: JSON nur bei Erfolg lesen
                meldung.value = 'BASG-Daten aktualisiert: ' + daten.anzahl + ' Einträge vom BASG.';
            } else {
                meldung.value = ''; // NEU: "wird geladen" wegnehmen
                fehlermeldung.value = 'BASG-Daten konnten nicht geladen werden (Fehler ' + antwort.status + ').'; // NEU: rot
            }

            datenLaden();            // Liste neu laden
            diagrammAktualisieren(); // Balken neu zählen
        }

        return { titel, engpassListe, suchbegriff, gefilterteListe, statusListe, gewaehlterStatus, filterSetzen, ausgewaehlterEintrag, detailsLaden, neuerEintrag, meldung, fehlermeldung, eintragAnlegen, neuerStatus, statusAendern, eintragLoeschen, diagrammCanvas, abmelden, basgAktualisieren }; // für das HTML freigeben
    }
}).mount('#app'); // Vue übernimmt das <div id="app">

//#endregion Schritt 4