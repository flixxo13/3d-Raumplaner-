# Datenvertrag v1

Typen: `src/data/contract.js`. Schema: `src/data/project.schema.json`. Alle Längen in cm, alle Winkel in Grad.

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

## Grenzen

- Datei höchstens 1 MB, UTF-8. 1 bis 20 Räume, 1 bis 500 Möbel, höchstens 50 Aufstellungen.
- Längen 1 bis 5000 cm, Kniestock ab 0 cm. Neigung 1 bis 89°. `rot` und `northDeg` von 0 bis unter 360.
- IDs beginnen mit einem Buchstaben, danach Buchstaben, Ziffern, `_` und `-`, höchstens 40 Zeichen.
- Unbekannte Felder sind verboten. `__proto__` wird ignoriert.
- Jede `roomId`, `itemId` und `wall` muss es geben. `assemblyHeight` ist nie kleiner als `h`.

## Speichern und Laden

- **Datei:** Sie ist das Archiv. Speichern, laden und erneut speichern ergibt dieselbe Datei.
- **Laden:** Größe → lesen → Version → Schema → Fachregeln → Vorschau → Bestätigung → ersetzen. Bis zur Bestätigung ändert sich nichts. Danach geht „Laden rückgängig machen“ bis zur nächsten gespeicherten Änderung oder bis zum Neuladen der Seite.
- **Browser:** Der letzte geprüfte Stand liegt in IndexedDB, Datenbank `umzugs-check`. Bei zwei offenen Tabs gilt der zuletzt gespeicherte.
- **Eingabeseite:** Sie zeigt den ersten Raum und das erste Möbelstück. Alles andere in der Datei bleibt erhalten.
- **Neue Version:** Ändert sich der Vertrag, steigt `schemaVersion`, und `validateProject` in `src/data/file.js` hebt alte Projekte vor der Schema-Prüfung an. Eine Datei aus Version 1 kommt dann als Testfall dazu.
