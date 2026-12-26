# Datenvertrag v1

Typen: `src/data/contract.js`. Alle Längen in cm, alle Winkel in Grad.

- **Maß:** `{ "cm": 240, "src": "measured" }`, Winkel: `{ "deg": 45, "src": "measured" }`.
- **Herkunft `src`:** `measured` (gemessen), `spec` (Hersteller), `estimated` (geschätzt).
- **Fehlt ein freiwilliges Feld, ist es noch nicht erfasst.** Es wird nie ein Wert erfunden.
- **Grundriss:** `x` nach rechts, `y` nach unten, `z` ab Boden. `rot` im Uhrzeigersinn. Möbelposition ist die Mitte der Grundfläche, `z` die Unterkante.
- **`northDeg`:** Himmelsrichtung von „oben“ im Grundriss, im Uhrzeigersinn ab Norden.

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `schemaVersion` | ja | `1` |
| `rooms.<id>.height` | ja | Raumhöhe |
| `rooms.<id>.outline` | nein | Eckpunkte im Uhrzeigersinn, Wand `i` läuft von Punkt `i` zum nächsten |
| `rooms.<id>.northDeg` | nein | siehe oben |
| `rooms.<id>.slopes` | ja | Liste aus `wall`, `knee` (Kniestock), `angle` (Neigung), beide mit Herkunft |
| `rooms.<id>.openings` | ja | noch leer, Türen und Fenster folgen |
| `items.<id>.name` | ja | Anzeigename |
| `items.<id>.h`, `d` | ja | Höhe, Tiefe |
| `items.<id>.w` | nein | Breite, für die Höhenprüfung nicht nötig |
| `items.<id>.assembled` | ja | `lying` oder `standing` |
| `items.<id>.assemblyHeight` | nein | nötige Raumhöhe für stehenden Aufbau laut Hersteller |
| `layouts.<id>` | ja | `roomId` und `placements` mit `itemId`, `x`, `y`, `z`, `rot` |

## Unsicherheit

| Herkunft | Länge | Winkel |
|---|---|---|
| `measured` | ±1 cm | ±1° |
| `spec` | ±0,5 cm | ±1° (Annahme) |
| `estimated` | ±10 cm | ±5° (Annahme) |

Schema-Prüfung und Migration kommen mit dem Datei-Import (AC-12).
