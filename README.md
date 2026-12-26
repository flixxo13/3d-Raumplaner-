# Umzugs-Check

Prüft, ob sich ein Schrank unter einer flachen Decke aufbauen lässt. Das Urteil berücksichtigt, wie sicher die Maße sind.

**Stand:** Erster Durchstich. Geprüft wird nur die Höhe. Die Rechnung für Dachschrägen ist vorhanden und getestet, aber noch nicht in der Eingabeseite. Das Projekt lässt sich als Datei speichern und wieder laden.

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
| `src/core` | Prüfregeln, ohne Browser |
| `src/data` | Datenvertrag, Eingabeprüfung, Datei und Browserspeicher |
| `src/state` | einziger Besitzer des Projektstands |
| `src/ui` | Seite und Texte |

Weiter: [Datenvertrag](docs/DATENVERTRAG_V1.md) · [Testergebnisse](TESTS.md) · [Fremde Bestandteile](ASSETS.md)
