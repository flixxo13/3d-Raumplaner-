# Umzugs-Check

Prüft, ob sich ein Schrank unter einer flachen Decke aufbauen lässt. Das Urteil berücksichtigt, wie sicher die Maße sind.

**Stand:** Erster Durchstich. Geprüft wird nur die Höhe. Die Rechnung für Dachschrägen ist vorhanden und getestet, aber noch nicht in der Eingabeseite.

## Befehle

Node 22.24.0, siehe `.node-version`.

| Befehl | Zweck |
|---|---|
| `npm ci` | Pakete installieren |
| `npm run dev` | lokal starten |
| `npm test` | Tests |
| `npm run typecheck` | Typprüfung |
| `npm run build` | fertige Seite nach `dist/` |

## Aufbau

| Ordner | Aufgabe |
|---|---|
| `src/core` | Prüfregeln, ohne Browser |
| `src/data` | Datenvertrag und Eingabeprüfung |
| `src/ui` | Seite und Texte |

Weiter: [Datenvertrag](docs/DATENVERTRAG_V1.md) · [Testergebnisse](TESTS.md) · [Fremde Bestandteile](ASSETS.md)
