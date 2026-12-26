# Datenvertrag v5

Typen: `src/data/contract.js`. Schema: `src/data/project.schema.json`. Alle Längen in cm, alle Winkel in Grad.

- **Maß:** `{ "cm": 240, "src": "measured" }`, Winkel: `{ "deg": 45, "src": "measured" }`.
- **Herkunft `src`:** `measured` (gemessen), `spec` (Hersteller), `estimated` (geschätzt).
- **Fehlt ein freiwilliges Feld, ist es noch nicht erfasst.** Es wird nie ein Wert erfunden.
- **Grundriss:** `x` nach rechts, `y` nach unten, `z` ab Boden. `rot` im Uhrzeigersinn. Möbelposition ist die Mitte der Grundfläche, `z` die Unterkante. Bei `rot` 0 zeigt die Rückseite nach oben, zu Wand 0.
- **`northDeg`:** Himmelsrichtung von „oben“ im Grundriss, im Uhrzeigersinn ab Norden.

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `schemaVersion` | ja | `5` |
| `rooms.<id>.height` | ja | Raumhöhe |
| `rooms.<id>.outline` | nein | Eckpunkte im Uhrzeigersinn, Wand `i` läuft von Punkt `i` zum nächsten |
| `rooms.<id>.outlineSrc` | nein | Herkunft der Wandlängen. Fehlt sie, rechnet die Prüfung mit „geschätzt“ |
| `rooms.<id>.cornerSrc` | nein | nur bei sechs Eckpunkten: Herkunft der beiden Wände an der inneren Ecke. Fehlt sie, gilt `outlineSrc` |
| `rooms.<id>.entry` | nein | Tür, durch die Möbel in diesen Raum kommen: freie Breite `w` und freie Höhe `h` bei offener Tür, oder `"none"` |
| `access.house`, `access.flat` | nein | Haustür und Wohnungstür, wie `entry`. `"none"` heißt: gibt es nicht |
| `rooms.<id>.northDeg` | nein | siehe oben |
| `rooms.<id>.slopes` | ja | Liste aus `wall`, `knee` (Kniestock), `angle` (Neigung), beide mit Herkunft |
| `rooms.<id>.openings.<id>` | nein | Tür, Fenster oder Heizkörper, siehe unten. `openings` selbst ist Pflicht, auch leer: `{}` |
| `items.<id>.name` | ja | Anzeigename |
| `items.<id>.kind` | nein | Möbelart, bestimmt Aussehen, Hinweise und ob `frontH` zählt |
| `items.<id>.h`, `d` | ja | Höhe, Tiefe |
| `items.<id>.frontH` | nein | nur Bett und Sofa: Höhe ohne Kopfteil oder Rückenlehne, nie größer als `h` |
| `items.<id>.w` | nein | Breite, für die Höhenprüfung nicht nötig |
| `items.<id>.assembled` | ja | `lying` (liegend aufbauen, dann aufrichten), `standing` (im Stehen aufbauen) oder `placed` (nur hinstellen) |
| `items.<id>.assemblyHeight` | nein | nötige Raumhöhe für stehenden Aufbau laut Hersteller |
| `items.<id>.transportParts` | nein | Teile, in die es zum Tragen zerlegt wird, je `h` (Länge), `w` (Breite), `d` (Dicke). Leere Liste: am Stück. Fehlt es, gilt nur bei `placed` „am Stück“ |
| `layouts.<id>` | ja | `roomId` und `placements` mit `itemId`, `x`, `y`, `z`, `rot` |

## Türen, Fenster und Heizkörper

| Feld | Bedeutung |
|---|---|
| `type` | `door`, `window` oder `radiator` |
| `wall` | Nummer der Wand |
| `from` | Abstand vom Anfang der Wand. Wer im Zimmer davorsteht, misst ab der linken Ecke |
| `width`, `height` | Breite, Höhe |
| `sill` | Fenster und Heizkörper: Boden bis Unterkante |
| `depth` | nur Heizkörper: so weit ragt er ab der Wand ins Zimmer |
| `hinge` | nur Tür: Türband am Anfang (`start`, links) oder Ende (`end`, rechts) |
| `opens` | nur Tür: `in` ins Zimmer, `out` nach außen |

## Unsicherheit

| Herkunft | Länge | Winkel |
|---|---|---|
| `measured` | ±1 cm | ±1° |
| `spec` | ±0,5 cm | ±1° (Annahme) |
| `estimated` | ±10 cm | ±5° (Annahme) |

## Grenzen

- Datei höchstens 1 MB, UTF-8. 1 bis 20 Räume, höchstens 500 Möbel, 20 Teile je Möbel, 50 Aufstellungen und 40 Öffnungen je Raum.
- Längen 1 bis 5000 cm, Kniestock, `from` und `sill` ab 0 cm. Neigung 1 bis 89°. `rot` und `northDeg` von 0 bis unter 360.
- IDs beginnen mit einem Buchstaben, danach Buchstaben, Ziffern, `_` und `-`, höchstens 40 Zeichen.
- Unbekannte Felder sind verboten. `__proto__` wird ignoriert.
- Jede `roomId`, `itemId` und `wall` muss es geben. `assemblyHeight` ist nie kleiner als `h`.
- Öffnungen brauchen `outline`, passen in ihre Wand und überschneiden sich nicht.

## Speichern und Laden

- **Datei:** Sie ist das Archiv. Speichern, laden und erneut speichern ergibt dieselbe Datei.
- **Laden:** Größe → lesen → Version → Schema → Fachregeln → Vorschau → Bestätigung → ersetzen. Bis zur Bestätigung ändert sich nichts. Danach geht „Laden rückgängig machen“ bis zur nächsten gespeicherten Änderung oder bis zum Neuladen der Seite.
- **Browser:** Der letzte geprüfte Stand liegt in IndexedDB, Datenbank `umzugs-check`. Bei zwei offenen Tabs gilt der zuletzt gespeicherte.
- **Eingabeseite:** Sie zeigt den ersten Raum und das erste Möbelstück, das aufgebaut werden muss. Alles andere in der Datei bleibt erhalten.
- **Zimmerseite:** Sie zeigt den ersten Raum und seine erste Aufstellung. Bisher gehen Rechtecke und L-Formen mit der Ecke bei 0, 0. Der Umriss beginnt mit der oberen Wand, Schrägen sitzen nur an den vier äußeren Seiten.
- **Alte Dateien:** `validateProject` in `src/data/file.js` hebt Version 1 an: `openings` wird von einer leeren Liste zu `{}`, sonst ändert sich nichts. Version 2 kannte `frontH` nicht, Version 3 kannte `entry`, `access` und `transportParts` nicht, Version 4 kannte `cornerSrc` und Heizkörper nicht. Testdatei: `test/fixtures/projekt-v1.json`. Eine ältere Seite kann Dateien aus Version 5 nicht lesen und sagt das.
