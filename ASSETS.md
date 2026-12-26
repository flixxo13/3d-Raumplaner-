# Fremde Bestandteile

Die fertige Seite enthält als einzige fremde Bibliothek Three.js, und nur im Musterzimmer. Schriften, Modelle, Bilder und Texturen sind nicht von anderen: Möbel und Oberflächen werden im Browser berechnet. `src/data/validate.generated.js` ist aus unserem Schema mit Ajv erzeugt.

| Paket | Version | Zweck | Lizenz |
|---|---|---|---|
| Three.js | 0.187.0 | 3D-Ansicht im Musterzimmer | MIT, Text liegt in `public/lizenzen/three.txt` |
| @types/three | 0.187.0 | nur Typprüfung | MIT |
| Vite | 8.4.6 | nur Build | MIT |
| TypeScript | 7.1.2 | nur Typprüfung | Apache-2.0 |
| Ajv | 8.20.0 | nur Entwicklung, erzeugt die Schema-Prüfung | MIT |
