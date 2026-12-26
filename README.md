# Umzugs-Check

Prüft, ob sich ein Schrank unter einer flachen Decke aufbauen lässt. Das Urteil berücksichtigt, wie sicher die Maße sind.

**Stand:** Der Umzugs-Check prüft die Höhe unter einer flachen Decke. „Eigenes Zimmer in 3D“ (`raum.html`) prüft ein Möbel an seiner Stelle, auch in L-förmigen Zimmern: Dachschräge, Aufrichten, Türen, Heizkörper, Wände und andere Möbel. Dazu prüft sie, ob es durch Haustür, Wohnungstür und Zimmertür kommt. Beide Seiten teilen sich ein Projekt, das sich als Datei speichern und laden lässt. Dazu gibt es ein festes Musterzimmer in 3D (`zimmer.html`).

## Befehle

Node 22.24.0, siehe `.node-version`.

| Befehl | Zweck |
|---|---|
| `npm ci` | Pakete installieren |
| `npm run dev` | lokal starten |
| `npm test` | Tests |
| `npm run typecheck` | Typprüfung |
| `npm run schema` | Prüffunktion neu erzeugen, nach jeder Änderung am Schema |
| `npm run build` | fertige Seite nach `dist/` |

## Aufbau

| Ordner | Aufgabe |
|---|---|
| `src/core` | Prüfregeln, Sonnenstand und Lichtrechnung, ohne Browser |
| `src/data` | Datenvertrag, Eingabeprüfung, Datei und Browserspeicher |
| `src/state` | einziger Besitzer des Projektstands |
| `src/view2d` | Grundriss im Formular |
| `src/view3d` | 3D-Ansicht, einziger Ort mit Three.js |
| `src/ui` | Seite und Texte |

Weiter: [Eigenes Zimmer](docs/EIGENES_ZIMMER.md) · [Musterzimmer](docs/MUSTERZIMMER.md) · [Datenvertrag](docs/DATENVERTRAG_V5.md) · [Testergebnisse](TESTS.md) · [Fremde Bestandteile](ASSETS.md)
