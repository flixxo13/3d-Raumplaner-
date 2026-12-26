# Eigenes Zimmer in 3D

Seite `raum.html`. Ein rechteckiges Zimmer mit Dachschrägen, Türen und Fenstern, dazu eigene Möbel. Sie teilt sich das Projekt mit dem Umzugs-Check.

## Bedienung

Möbel antippen, dann ziehen. Nur ein ausgewähltes Möbel lässt sich ziehen, sonst verschiebt man beim Umschauen versehentlich etwas. Daneben dreht ein Finger die Ansicht, zwei Finger zoomen und verschieben. Beim Ziehen rastet ein Möbel an Wänden und Nachbarn ein. „Abstand“ nimmt dieselbe Stelle als Zahl. Jeder Schritt lässt sich zurücknehmen. „Ganzer Raum“ erscheint, sobald die Ansicht bewegt wurde. Gleiche Namen bekommen in der Anzeige eine Nummer.

### Türen, Fenster und Schrägen

- Wand antippen, dann „+ Tür“, „+ Fenster“ oder „+ Schräge“. Vordere Wände sind in 3D ausgeblendet, dort gilt ihr Buchstabe. Im kleinen Grundriss unter „Raum“ geht es genauso.
- „In 2D“ und „In 3D“ zeigen dasselbe Zimmer und lassen sich gleich bedienen. Von oben markieren Streifen auf der Wand Türen (blau) und Fenster (hell).
- Eine ausgewählte Tür oder ein ausgewähltes Fenster lässt sich an der Wand entlangziehen, auch um die Ecke. Die Abstände zu beiden Ecken stehen am Bild. Gezogen wird nur an Stellen, an denen die Öffnung passt.
- Genaue Maße stehen in der Karte darunter. Ist eine Zahl unmöglich, sagt die Karte warum, und der Raum bleibt unverändert.
- Neue Teile haben übliche Größen und gelten als geschätzt. Nach dem Ziehen gilt nur der Abstand als geschätzt, die übrigen Maße behalten ihre Herkunft.
- Schrägen werden nur über Zahlen geändert, weil Kniestock und Neigung gemessene Werte sind.
- Je Ziehen gibt es ein „Rückgängig“ und ein Speichern.

Regeln: `src/core/fixture.js` (wo passt es) und `src/core/wall-pick.js` (was liegt unter dem Finger).

Das Beispielzimmer wird nie gespeichert.

## Was geprüft wird

Regeln: `src/core/place.js`. Das schlechteste Teilurteil zählt, die vier Urteile und Unsicherheiten sind dieselben wie im Umzugs-Check.

| Prüfung | Regel |
|---|---|
| Stehen | Decke über allen Ecken der Grundfläche. Bett und Sofa zählen nur hinten mit voller Höhe, davor mit der Höhe ohne Kopfteil oder Lehne |
| Aufrichten | Ganze Bewegungsbahn über eine Bodenkante, nach vorn oder hinten, dazu freier Boden: Höhe plus Tiefe |
| Tür nach innen | Viertelkreis, nicht das Quadrat |
| Tür nach außen | 60 cm frei vor der Tür |
| Lücke | Platz zwischen den Nachbarn mit allen Unsicherheiten |
| Fenster, Schranktüren, Schubladen | nur ein Hinweis, kein Urteil |

Geht das Aufrichten an der Stelle nicht, sucht die Seite eine andere: erst zwischen den Möbeln, dann im leeren Zimmer. Gesucht wird im Raster von 10 cm und gerade zu den Wänden. Findet sie zu wenig freien Boden, gibt es kein „passt nicht“, sondern kein Urteil.

**Nicht geprüft:** Treppenhaus, Flure, Aufzug und der Platz zum Drehen vor und hinter den Türen, der Weg vom Aufrichten zum Stellplatz, Heizkörper, Lampen, Balken, und Dachfenster. Ob Schranktüren und Schubladen wirklich ganz aufgehen, weiß die Seite nicht. Sie weist nur darauf hin, wenn etwas direkt davor steht. Bei „Regal“, „Anderes“ und Schränken aus dem Umzugs-Check fehlt dieser Hinweis.

## Weg durch die Türen

Regeln: `src/core/transport.js`. Eigenes Urteil neben dem am Stellplatz, damit ein „Passt hier“ nie verdeckt, dass ein Möbel nicht hineinkommt.

- Haustür, Wohnungstür und Zimmertür, jeweils mit freier Breite und Höhe. Die Türbreite im Raum zählt nicht, weil dort oft das größere Türblatt steht. Fehlt eine Tür, gibt es kein „passt“.
- Jedes Stück gilt als Kiste, die gerade durch die Öffnung geht: aufrecht, gekippt oder schräg gekantet. Reserve 3 cm insgesamt, nicht je Seite.
- „Passt nicht“ gibt es nur für kistenförmige Möbel: Schrank, Regal, Kommode. Bei Bett, Sofa, Tisch, Stuhl und „Anderes“ heißt es dann „Noch kein Urteil“, weil sich die echte Form vielleicht hindurchdrehen lässt.
- Was aufgebaut werden muss, braucht die Angabe „am Stück“ oder „zerlegt“. Zerlegt zählt das ungünstigste Teil.

## Annahmen

Neue Tür 86 × 200 cm, neues Fenster 120 × 120 cm ab 90 cm Höhe, ohne Platz kleiner. Neue Schräge mit 100 cm Kniestock und 45°, höher, wenn sonst eine Tür oder ein Fenster nicht darunter passt. 60 cm vor einer Tür nach außen. Fensterflügel reichen um die halbe Fensterbreite ins Zimmer. Einen stehenden Schrank zu drehen zählt bei der Suche wie 100 cm Schieben. Einrasten ab 7 cm. Türen und Schubladen brauchen 50 cm. Ein Kopfteil ist höchstens 12 cm tief, eine Rückenlehne 35 cm. Ab wann ein Maß als ungewöhnlich gilt, steht in `KINDS` in `src/data/item-form.js`.

## Licht

Einfaches, gleichmäßiges Licht mit Schatten der Möbel. Die Lichtrechnung des Musterzimmers kennt bisher nur ein Fenster und keine Schrägen.
