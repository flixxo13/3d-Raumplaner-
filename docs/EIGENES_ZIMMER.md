# Eigenes Zimmer in 3D

Seite `raum.html`. Ein rechteckiges oder L-förmiges Zimmer mit Dachschrägen, Türen, Fenstern und Heizkörpern, dazu eigene Möbel. Sie teilt sich das Projekt mit dem Umzugs-Check.

## Bedienung

Möbel antippen, dann ziehen. Nur ein ausgewähltes Möbel lässt sich ziehen, sonst verschiebt man beim Umschauen versehentlich etwas. Daneben dreht ein Finger die Ansicht, zwei Finger zoomen und verschieben. Beim Ziehen rastet ein Möbel an Wänden und Nachbarn ein. „Abstand“ nimmt dieselbe Stelle als Zahl. Jeder Schritt lässt sich zurücknehmen. „Ganzer Raum“ erscheint, sobald die Ansicht bewegt wurde. Gleiche Namen bekommen in der Anzeige eine Nummer.

### Rot: steckt in etwas

Steckt ein Möbel in einem anderen, in einer Wand, im Heizkörper oder in der Schräge, wird es sofort rot, in 2D und 3D, bei Tag und Nacht und schon beim Ziehen. Dasselbe gilt, wenn es höher ist als die Decke. Ein Schild mit ✕ sagt an der Stelle, worin es steckt. Zwei Möbel ineinander bekommen ein gemeinsames Schild. Der rote Umriss ist auch durch andere Möbel hindurch zu sehen.

Rot heißt immer auch „Passt nicht“. Ist es nach den Maßen offen („Bitte nachmessen“), wird nichts rot. Türen, Aufrichten und Lücken stehen weiter nur in der Karte und in der Liste. Regeln: `src/core/stuck.js`, mit denselben Befunden wie das Urteil.

### Türen, Fenster, Heizkörper und Schrägen

- Wand antippen, dann „+ Tür“, „+ Fenster“, „+ Heizung“ oder „+ Schräge“. Vordere Wände sind in 3D ausgeblendet, dort gilt ihr Buchstabe. Im kleinen Grundriss unter „Raum“ geht es genauso. Türen und Fenster in ausgeblendeten Wänden zeigt ein farbiger Streifen am Boden, er lässt sich antippen.
- „In 2D“ und „In 3D“ zeigen dasselbe Zimmer und lassen sich gleich bedienen. Wer die Ansicht mit dem Finger kippt, wechselt ebenso. Von oben markieren Streifen auf der Wand Türen (blau) und Fenster (hell), Heizkörper sind oben orange.
- Eine ausgewählte Tür, ein Fenster oder ein Heizkörper lässt sich an der Wand entlangziehen, auch um die Ecke. Die Abstände zu beiden Ecken stehen am Bild. Gezogen wird nur an Stellen, an denen die Öffnung passt.
- Genaue Maße stehen in der Karte darunter. Ist eine Zahl unmöglich, sagt die Karte warum, und der Raum bleibt unverändert.
- Neue Teile haben übliche Größen und gelten als geschätzt. Nach dem Ziehen gilt nur der Abstand als geschätzt, die übrigen Maße behalten ihre Herkunft.
- Die gelben Linien der Schräge sind nur von oben zu sehen oder solange etwas ausgewählt ist.
- Schrägen werden nur über Zahlen geändert, weil Kniestock und Neigung gemessene Werte sind.
- Je Ziehen gibt es ein „Rückgängig“ und ein Speichern.

### L-Form

Ein L ist ein Rechteck, dem eine Ecke fehlt.

- Wand antippen, dann „+ L-Form“: Es fehlt die Ecke, die der Stelle am nächsten ist. Oder unter „Raum“ die Form wählen.
- Der runde Griff an der inneren Ecke lässt sich in 2D und 3D ziehen. „Andere Ecke“ versetzt sie, „Löschen“ macht wieder ein Rechteck.
- Gemessen werden die beiden ganzen Wände und die beiden an der inneren Ecke. Der Rest ergibt sich. Die Buchstaben laufen im Uhrzeigersinn ab oben, im L bis F.
- Ist bei einer Form etwas im Weg, steht es unter „Raum“ rot im Grundriss und lässt sich dort entfernen. Das gilt erst mit „Übernehmen“.
- Türen bleiben beim Umbau an ihrer Stelle. Beginnt ihre Wand danach woanders, gilt der neue Abstand als geschätzt. Bei einer Zahl für die Ecke bleibt dagegen der gemessene Abstand.
- Eine Schräge gilt als eine Dachfläche über dem ganzen Zimmer. An den beiden inneren Wänden gibt es deshalb keine.

Regeln: `src/core/corner.js`. Weiter: `src/core/fixture.js` (wo passt es) und `src/core/wall-pick.js` (was liegt unter dem Finger).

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
| Fehlende Ecke, Heizkörper | feste Hindernisse beim Stehen, Aufrichten und in Lücken, mit ihren Unsicherheiten. Darüber und darunter ist Platz |
| Fenster, Schranktüren, Schubladen, Abstand zum Heizkörper | nur ein Hinweis, kein Urteil |

Geht das Aufrichten an der Stelle nicht, sucht die Seite eine andere: erst zwischen den Möbeln, dann im leeren Zimmer. Gesucht wird im Raster von 10 cm und gerade zu den Wänden. Findet sie zu wenig freien Boden, gibt es kein „passt nicht“, sondern kein Urteil.

**Nicht geprüft:** Treppenhaus, Flure, Aufzug und der Platz zum Drehen vor und hinter den Türen, der Weg vom Aufrichten zum Stellplatz, ob eine Tür an einen Heizkörper schlägt, Heizungsrohre, Lampen, Balken und Dachfenster. Ob Schranktüren und Schubladen wirklich ganz aufgehen, weiß die Seite nicht. Sie weist nur darauf hin, wenn etwas direkt davor steht. Bei „Regal“, „Anderes“ und Schränken aus dem Umzugs-Check fehlt dieser Hinweis.

## Weg durch die Türen

Regeln: `src/core/transport.js`. Eigenes Urteil neben dem am Stellplatz, damit ein „Passt hier“ nie verdeckt, dass ein Möbel nicht hineinkommt.

- Haustür, Wohnungstür und Zimmertür, jeweils mit freier Breite und Höhe. Die Türbreite im Raum zählt nicht, weil dort oft das größere Türblatt steht. Fehlt eine Tür, gibt es kein „passt“.
- Jedes Stück gilt als Kiste, die gerade durch die Öffnung geht: aufrecht, gekippt oder schräg gekantet. Reserve 3 cm insgesamt, nicht je Seite.
- „Passt nicht“ gibt es nur für kistenförmige Möbel: Schrank, Regal, Kommode. Bei Bett, Sofa, Tisch, Stuhl und „Anderes“ heißt es dann „Noch kein Urteil“, weil sich die echte Form vielleicht hindurchdrehen lässt.
- Was aufgebaut werden muss, braucht die Angabe „am Stück“ oder „zerlegt“. Zerlegt zählt das ungünstigste Teil.

## Annahmen

Neuer Heizkörper 100 × 60 cm, 10 cm über dem Boden, bis 15 cm ab der Wand, ohne Platz kleiner. Hinweis ab weniger als 30 cm Abstand, nach einer Empfehlung der Verbraucherzentrale Rheinland-Pfalz, zitiert bei [homeandsmart.de](https://www.homeandsmart.de/heizkoerper-freistellen-abstand-moebel-vorhang-40192a-0007-316706). Neue fehlende Ecke 35 % von Breite und Länge, mindestens 10 cm, daneben mindestens 50 cm. Neue Tür 86 × 200 cm, neues Fenster 120 × 120 cm ab 90 cm Höhe, ohne Platz kleiner. Neue Schräge mit 100 cm Kniestock und 45°, höher, wenn sonst eine Tür oder ein Fenster nicht darunter passt. 60 cm vor einer Tür nach außen. Fensterflügel reichen um die halbe Fensterbreite ins Zimmer. Einen stehenden Schrank zu drehen zählt bei der Suche wie 100 cm Schieben. Einrasten ab 7 cm. Türen und Schubladen brauchen 50 cm. Ein Kopfteil ist höchstens 12 cm tief, eine Rückenlehne 35 cm. Ab wann ein Maß als ungewöhnlich gilt, steht in `KINDS` in `src/data/item-form.js`.

## Licht

Unten auf „Licht“ tippen: Uhrzeit, Rollo, Lampe und wohin das erste Fenster zeigt. Fehlt diese Angabe, gilt Südwesten als Annahme. Sie steht als `northDeg` im Projekt, Uhrzeit, Rollo und Lampe werden nicht gespeichert. Rollo und Lampe gelten für alle Fenster und Lampen zugleich.

| Teil | Umsetzung |
|---|---|
| Sonne | wie im Musterzimmer: 21. April, Mitte Deutschlands, immer klar. Scharfer Schatten der Grafikkarte |
| Himmel, Lampe, Rückwürfe | `src/core/room-light.js`, dasselbe Verfahren wie im Musterzimmer, aber für L-Form, Schrägen, beliebige Fenster und gedrehte Möbel. Gemeinsamer Unterbau: `src/core/light-grid.js` |
| Ablauf | Gerechnet wird in einem eigenen Prozess (`src/view3d/light-worker.js`). Beim Ziehen gröber, nach dem Loslassen genau. Bis neues Licht da ist, bleibt das alte zu sehen |
| Belichtung | `planningExposure` in `src/core/daylight.js`: wie im Musterzimmer, dazu ein schwaches Restlicht, damit man auch nachts planen kann. Aussicht und Rollostoff werden dafür gedämpft (`outsideDimming`, `clothDimming`), sonst wäre der Nachthimmel taghell |
| Große Zimmer | gröbere Lichtfelder statt mehr |

**Vereinfacht:** Die Deckenlampe ist nur gedacht, sie zählt bei keinem Urteil. Im L hängt in jedem Arm eine. Ohne Fenster leuchtet sie immer. Möbel sind in der Rechnung Quader, Türen sind zu. Möbelseiten dicht an einer Wand sind heller als in echt, weil man sie durch ausgeblendete Wände sieht.
