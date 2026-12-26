# Testergebnisse

Stand: 26.12.2026, Code-Commit `160feb2`. Status: PASS, FAIL, UNTESTED, BLOCKED, N/A.

| AC | Prüfung | Ergebnis | Umgebung |
|---|---|---|---|
| AC-09 | Eingabe → Urteil mit Grund; leere, negative, sinnlose Eingabe → Meldung, kein Urteil. `npm test` und Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 780, lokaler Server |
| AC-09 | Teil 2, Fehleingabe über einen Link → Meldung, kein Urteil | UNTESTED | Galaxy S23 |
| AC-09 | Dasselbe über einen Link | UNTESTED | Galaxy S26 Ultra |
| AC-09 | Teil 1, gültige Eingabe über einen Link: Decke 240 geschätzt, Schrank 200 geschätzt × 60 gemessen, liegend → „Höhe passt“, mindestens 11,3 cm | PASS | Galaxy S23, Screenshot vom 26.12.2026 |
| AC-10 | Fünf Urteilsfälle, `npm test` | PASS | Node 22.24.0, Linux |
| AC-11 | Schrägen-Beispiel, reine Geometrie, `npm test` | PASS | Node 22.24.0, Linux |
| Zusatz | Schrägen-Beispiel mit Messunsicherheit → nachmessen, `npm test` | PASS | Node 22.24.0, Linux |
| AC-12 | Speichern, laden, erneut speichern → dieselbe Datei, `npm test` | PASS | Node 22.24.0, Linux |
| AC-12 | Datei an jeder Stelle abgeschnitten → abgelehnt, `npm test` | PASS | Node 22.24.0, Linux |
| AC-12 | Beides über die Seite, dazu Neuladen, Vorschau, Rückgängig, gesperrter Speicher. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 780, lokaler Server |
| AC-12 | Dasselbe über einen Link | UNTESTED | Galaxy S23 |
| AC-12 | Dasselbe über einen Link | UNTESTED | Galaxy S26 Ultra |

Insgesamt 90 von 90 Tests bestanden. Typprüfung und Build ohne Fehler.

Nicht geprüft: Vorleseprogramme, Safari, Firefox, ältere Geräte.
