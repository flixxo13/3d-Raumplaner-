# Musterzimmer

Ein fester Raum in 3D (`zimmer.html`). Raum und Möbel stehen in `src/data/showroom.js`, in cm und mit denselben Koordinaten wie im Datenvertrag. Fenster, Lampen und Möbelformen sind noch nicht Teil des Datenvertrags v1.

## Licht

| Quelle | Umsetzung |
|---|---|
| Sonne | Richtung aus Datum, Uhrzeit und Ort (`src/core/sun.js`). Ein `DirectionalLight` mit Schatten. |
| Himmel, Lampe, Rückwürfe | Eigene Rechnung in `src/core/light-field.js`. Alle Flächen sind in Felder von rund 10 cm geteilt. Beim Start wird verfolgt, was jedes Feld sieht. Danach läuft das Licht bei jeder Reglerbewegung mit. |
| Glanz | Kleine neutrale Umgebung mit hellem Fenster |
| Stärke und Farbe | Nur in `src/core/daylight.js`. Werte nach Augenmaß, nicht gemessen. |

**Abweichung vom 3D-Leitfaden:** Statt `RectAreaLight` und Punktlicht wird das indirekte Licht berechnet. `RectAreaLight` wirft keine Schatten, Licht schiene also durch Möbel hindurch. Außerdem kosten so weder Himmel noch Lampe Zeit beim Zeichnen. Der Farbeindruck nutzt `ACESFilmicToneMapping`: Im Bildvergleich waren bei `NeutralToneMapping` dunkle Stellen nachts zu bunt, bei `AgXToneMapping` war der Tag zu flau.

**Vereinfacht:** nur achsenparallele Quader in der Lichtrechnung, nur matte Rückwürfe, keine Spiegelbilder, Wetter immer klar.

## Bedienung

Ein Finger dreht, zwei Finger zoomen und verschieben. Wände und Decke, die im Weg stehen, werden ausgeblendet, ebenso Möbel an diesen Wänden. Gezeichnet wird nur bei Änderungen.

Unter „Mehr“ stehen die Bildqualität und die Messungen für AC-21 und AC-22. „Automatisch“ beginnt mit „mittel“ und richtet sich nach der gemessenen Bildzeit.
