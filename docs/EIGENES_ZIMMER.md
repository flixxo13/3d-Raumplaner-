# Eigenes Zimmer in 3D

Seite `raum.html`. Ein rechteckiges Zimmer mit Dachschrägen, Türen und Fenstern, dazu eigene Möbel. Sie teilt sich das Projekt mit dem Umzugs-Check.

## Bedienung

Möbel antippen, dann ziehen. Nur ein ausgewähltes Möbel lässt sich ziehen, sonst verschiebt man beim Umschauen versehentlich etwas. Daneben dreht ein Finger die Ansicht, zwei Finger zoomen und verschieben. Beim Ziehen rastet ein Möbel an Wänden und Nachbarn ein. „Abstand“ nimmt dieselbe Stelle als Zahl. Jeder Schritt lässt sich zurücknehmen.

Das Beispielzimmer wird nie gespeichert.

## Was geprüft wird

Regeln: `src/core/place.js`. Das schlechteste Teilurteil zählt, die vier Urteile und Unsicherheiten sind dieselben wie im Umzugs-Check.

| Prüfung | Regel |
|---|---|
| Stehen | Decke über allen Ecken der Grundfläche |
| Aufrichten | Ganze Bewegungsbahn über eine Bodenkante, nach vorn oder hinten, dazu freier Boden: Höhe plus Tiefe |
| Tür nach innen | Viertelkreis, nicht das Quadrat |
| Tür nach außen | 60 cm frei vor der Tür |
| Lücke | Platz zwischen den Nachbarn mit allen Unsicherheiten |
| Fenster | nur ein Hinweis, kein Urteil |

Geht das Aufrichten an der Stelle nicht, sucht die Seite eine andere: erst zwischen den Möbeln, dann im leeren Zimmer. Gesucht wird im Raster von 10 cm und gerade zu den Wänden. Findet sie zu wenig freien Boden, gibt es kein „passt nicht“, sondern kein Urteil.

**Nicht geprüft:** Weg durch Treppenhaus und Türen, der Weg vom Aufrichten zum Stellplatz, Heizkörper, Lampen, Balken, Dachfenster und Türen von Schränken.

## Annahmen

60 cm vor einer Tür nach außen. Fensterflügel reichen um die halbe Fensterbreite ins Zimmer. Einen stehenden Schrank zu drehen zählt bei der Suche wie 100 cm Schieben. Einrasten ab 7 cm.

## Licht

Einfaches, gleichmäßiges Licht mit Schatten der Möbel. Die Lichtrechnung des Musterzimmers kennt bisher nur ein Fenster und keine Schrägen.
