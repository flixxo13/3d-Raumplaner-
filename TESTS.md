# Testergebnisse

Stand: 26.12.2026, Code-Commit `11c3b8c`. Status: PASS, FAIL, UNTESTED, BLOCKED, N/A.

| AC | Prüfung | Ergebnis | Umgebung |
|---|---|---|---|
| AC-09 | Eingabe → Urteil mit Grund; leere, negative, sinnlose Eingabe → Meldung, kein Urteil. `npm test` und Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 780, lokaler Server |
| AC-09 | Dasselbe über einen Link | UNTESTED | Galaxy S23 |
| AC-09 | Dasselbe über einen Link | UNTESTED | Galaxy S26 Ultra |
| AC-10 | Fünf Urteilsfälle, `npm test` | PASS | Node 22.24.0, Linux |
| AC-11 | Schrägen-Beispiel, reine Geometrie, `npm test` | PASS | Node 22.24.0, Linux |
| Zusatz | Schrägen-Beispiel mit Messunsicherheit → nachmessen, `npm test` | PASS | Node 22.24.0, Linux |

Insgesamt 54 von 54 Tests bestanden. Typprüfung und Build ohne Fehler.

Nicht geprüft: Vorleseprogramme, Safari, Firefox, ältere Geräte.
