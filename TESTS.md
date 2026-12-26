# Testergebnisse

Stand: 26.12.2026, Musterzimmer am Commit, der diese Zeile enthält, übrige Prüfungen an `160feb2`. Status: PASS, FAIL, UNTESTED, BLOCKED, N/A.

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
| AC-15 | Uhrzeit ändert Sonnenrichtung und Farbe, Rollo nimmt mehr als 95 % des Tageslichts, Lampe schaltet, `npm test` und Bildvergleich | PASS | Node 22.24.0 und Chromium, Linux |
| AC-15 | Dasselbe über einen Link, 13 Screenshots | PASS | Galaxy S23, 26.12.2026 |
| AC-16 | Eindruck: läuft auch in hoher Qualität gut, ohne Messwerte | PASS | Galaxy S23, 26.12.2026 |
| AC-16 | Antippen und Bildzeit nach AC-21 und AC-22, auch im Profil „niedrig“. Messung unter „Mehr“ | UNTESTED | Galaxy S23 |
| AC-16 | Dasselbe | UNTESTED | Galaxy S26 Ultra |
| AC-17 | Aussehen freigegeben, erste Fassung (Pull Request 4) | PASS | Felix, Galaxy S23, 26.12.2026 |
| AC-17 | Verbesserte Fassung: Lampe, Nacht, Fensterrahmen, Rollo | UNTESTED | Felix |
| Zusatz | Bedienfeld ein- und ausklappen, danach Regler und Knöpfe wieder bedienbar. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Zusatz | Sonnenstand an fünf Zeitpunkten auf 0,1° wie PyEphem, `npm test` | PASS | Node 22.24.0, Linux |
| Zusatz | Ein Finger dreht, zwei Finger zoomen und verschieben, „Ganzer Raum“ stellt zurück, Grafikverlust wird aufgefangen, in Ruhe wird nichts gezeichnet. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Zusatz | Umzugs-Check: Eingabe → Urteil, Wechsel ins Musterzimmer und zurück, Angaben bleiben. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 |
| Zimmer | AC-10 und AC-11 an der geplanten Stelle: dieselben Zahlen wie im Umzugs-Check und in der Schrägen-Formel, `npm test` | PASS | Node 22.24.0, Linux |
| Zimmer | Aufrichten unter zwei Schrägen, auch schräg zum First: stimmt mit einer unabhängigen Abtastung der Bewegung überein, `npm test` | PASS | Node 22.24.0, Linux |
| Zimmer | Türen, Fenster, Wände, Nachbarmöbel, zu wenig Boden, `npm test` | PASS | Node 22.24.0, Linux |
| Zimmer | Datei aus Version 1 laden, alle Angaben bleiben, `npm test` | PASS | Node 22.24.0, Linux |
| Zimmer | Raum eingeben, Möbel anlegen, mit dem Finger ziehen, Abstand als Zahl, drehen, Rückgängig, Neuladen, Wechsel zum Umzugs-Check und zurück, Grafikverlust. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Zimmer | Raum zehnmal neu aufgebaut: belegter Grafikspeicher bleibt gleich | PASS | Chromium, Linux |
| Zimmer | Unklares Urteil „Beim Aufbauen fehlen etwa 238,6 cm“ nachgestellt: Ursache und nötige Höhe stehen im Text, ungewöhnliche Tiefe fällt auf. Schranktüren, Kopfteil unter der Schräge, gleiche Namen, Datei aus Version 2, `npm test` | PASS | Node 22.24.0, Linux |
| Zimmer | Raum passt in den freien Bereich, auch 10 × 12 m und im Querformat. „Ganzer Raum“ erscheint nach dem Bewegen und stellt zurück. Bedienung per Skript | PASS | Chromium, Linux, 360 × 660 und 780 × 360 mit Touch |
| Zimmer | Erste Fassung (Pull Request 6) über einen Link: Raum, Möbel, Liste und Urteile, 8 Screenshots | PASS | Galaxy S23, 26.12.2026 |
| Zimmer | Möbel lassen sich flüssig ziehen, nach Gefühl, ohne Messwerte | PASS | Felix, Galaxy S23, 26.12.2026 |
| Zimmer | Nachbesserung nach diesem Test über einen Link | UNTESTED | Galaxy S23 |
| Türen | Von Hand gerechnete Fälle zu allen vier Urteilen, fehlende Tür, zerlegte Möbel, Sofa, `npm test` | PASS | Node 22.24.0, Linux |
| Türen | Regel gegen unabhängige Abtastung aller Kippwinkel (400 zufällige Fälle). „Passt nicht“ gegen Schnitte durch die Mitte der Kiste (800 zufällige Kisten): auch Drehen in der Tür hilft nicht, `npm test` | PASS | Node 22.24.0, Linux |
| Türen | Dateien aus Version 1 bis 3 laden, alle Angaben bleiben, `npm test` | PASS | Node 22.24.0, Linux |
| Türen | Türen eintragen, Fehleingabe, Teile anlegen und entfernen, Urteil in Karte und Liste, Neuladen. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Türen | Dasselbe über einen Link | UNTESTED | Galaxy S23 |

| Einbauen | Nächste passende Stelle für Tür und Fenster: gültig und keine nähere übersehen, gegen Abtastung in 400 zufälligen Räumen, `npm test` | PASS | Node 22.24.0, Linux |
| Einbauen | Antippen in 3D und von oben, ausgeblendete Wände, Ziehen aus drei Blickrichtungen, Wechsel an der Ecke, `npm test` | PASS | Node 22.24.0, Linux |
| Einbauen | Ein Ziehen ergibt ein Speichern und ein „Rückgängig“, das Urteil folgt der Tür, Datei bleibt gültig, `npm test` | PASS | Node 22.24.0, Linux |
| Einbauen | Wand antippen, Tür und Schräge einbauen, in 2D und 3D ziehen, Zahl und Fehleingabe, Neuladen. Dazu Möbel ziehen, drehen und zoomen wie bisher. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Einbauen | Fenster zehnmal ein- und ausgebaut: belegter Grafikspeicher bleibt gleich | PASS | Chromium, Linux |
| Einbauen | Dasselbe über einen Link | UNTESTED | Galaxy S23 |
| L-Form | Umriss, Decke, Möbel in der fehlenden Ecke, Ziehen und Aufrichten für alle vier Ecken, teils gegen Abtastung mit zufälligen Maßen, `npm test` | PASS | Node 22.24.0, Linux |
| L-Form | Rechteck zu L und zurück: Türen und Schrägen bleiben an ihrer Stelle, Mindestmaße, Eingabe, Datei aus Version 4, `npm test` | PASS | Node 22.24.0, Linux |
| Heizkörper | Darin, bündig davor, darüber, Nische daneben, Boden zum Aufrichten, alle vier Wände, `npm test` | PASS | Node 22.24.0, Linux |
| L-Form, Heizkörper | L eingeben, Heizkörper unter dem Fenster und an der inneren Wand, beides in 2D und 3D ziehen, Schrank davor, Schräge, Neuladen. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| L-Form, Heizkörper | Heizkörper zehnmal ein- und ausgebaut: belegter Grafikspeicher bleibt gleich | PASS | Chromium, Linux |
| L-Form | Form unter „Raum“ wechseln, während ein Fenster an einer ausgeblendeten Wand sitzt: Meldung ohne sichtbares Fenster (Pull Request 10) | FAIL | Galaxy S23, 26.12.2026 |
| L-Form | Danach: Fenster rot im Grundriss, „Entfernen“, „Übernehmen“, Rückgängig, Streifen am Boden. `npm test` und Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| L-Form, Heizkörper | Dasselbe über einen Link | UNTESTED | Galaxy S23 |
| Licht | Himmelslicht wie im Musterzimmer (bis 12 % Abweichung), alle vier Wände gleich, zwei Fenster, Rollo, L-Form, Schräge, gedrehte Möbel, Himmelsrichtung, `npm test` | PASS | Node 22.24.0, Linux |
| Licht | Uhrzeit, Rollo, Lampe, Himmelsrichtung samt Neuladen, Zimmer ohne Fenster, L-Form mit Schräge, Schrank und Fenster mit Touch ziehen, Grafikverlust. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Licht | Heizkörper zehnmal ein- und ausgebaut: belegter Grafikspeicher bleibt gleich. In Ruhe wird nichts gezeichnet | PASS | Chromium, Linux |
| Licht | Musterzimmer nach dem Umbau des gemeinsamen Codes: Bild auf den Bildpunkt gleich | PASS | Chromium, Linux |
| Licht | Erste Fassung (Pull Request 12) über einen Link, 14 Screenshots: am Tag bei wenig Fensterlicht überbelichtet, nachts mit Rollo ganz schwarz | FAIL | Galaxy S23, 26.12.2026 |
| Licht | Danach: Spiegelung und Belichtung richten sich nach dem Licht im Zimmer, Restlicht, Linien der Schräge nur beim Planen. `npm test` und Bildvergleich | PASS | Chromium, Linux, Handygröße |
| Licht | Nachbesserung (Pull Request 13) über einen Link, 10 Screenshots: nachts Himmel taghell und Rollo grellweiß, Rollo am Tag ohne Stoff, „In 3D“ steht trotz räumlicher Ansicht da | FAIL | Galaxy S23, 26.12.2026 |
| Licht | Zweite Nachbesserung: Tag und Nacht, jeweils Rollo offen und zu, Lampe an und aus, von innen auf das Fenster und in der Übersicht. Beschriftung nach dem Kippen aus der 2D-Ansicht | PASS | Chromium |
| Licht | Zweite Nachbesserung über einen Link, flüssiges Ziehen | UNTESTED | Galaxy S23 |
| Rot | Rot genau dann, wenn das Urteil aus demselben Grund „Passt nicht“ heißt (500 zufällige Zimmer), Stelle und Text je Fall von Hand gerechnet, `npm test` | PASS | Node 22, Linux |
| Rot | Tag und Nacht in 2D und 3D, Kommode und Schrank mit Touch in 2D gezogen: rot schon beim Ziehen, nach „Rückgängig“ weg. Belegter Grafikspeicher bleibt gleich. Bedienung per Skript | PASS | Chromium, Linux, Handygröße 360 × 660 mit Touch |
| Rot | Rechenzeit der Prüfung: 0,05 ms bei 3, 0,7 ms bei 15 Möbeln | PASS | Chromium, Linux |
| Rot | Dasselbe über einen Link, flüssiges Ziehen | UNTESTED | Galaxy S23 |

Insgesamt 296 von 296 Tests bestanden. Typprüfung und Build ohne Fehler.

Nicht geprüft: Vorleseprogramme, Safari, Firefox, ältere Geräte, Laptop mit Radeon 610M, Galaxy A55. Grau- und Weißkugel aus dem 3D-Leitfaden fehlen im Musterzimmer.
