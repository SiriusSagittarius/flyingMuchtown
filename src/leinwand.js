// Zeichenflächen für Texturen im normalen Speicher halten statt in der Grafikkarte (2D-Canvas mit willReadFrequently).
//  · Stürzt der Grafikteil des Browsers ab oder beendet Android ihn im Hintergrund, sind Zeichenflächen in der Grafikkarte
//    danach leer. three.js lädt nach „webglcontextrestored“ alle Texturen neu hoch, dann aus leeren Flächen: schwarze Häuser,
//    keine Bürgersteige, keine Ladenschilder. Im normalen Speicher bleiben die Bilder erhalten.
//  · Die Wandbilder werden nach dem Zeichnen zurückgelesen (wallArrayTexture in nrw-level.js), aus der Grafikkarte dauert das.
//    Gemessen am 23.12.2026: Der Start von Much blockiert damit 3,7 statt 4,8 s.
// Gilt nur für Flächen, die nicht auf der Seite hängen. Was man direkt sieht oder was in jedem Bild neu gemalt wird (Radar,
// Karte, Startpunkt-Fenster, Aufnahme), hängt beim Anlegen schon im Dokument und bleibt in der Grafikkarte.
// Muss in main.js der erste Import sein, damit auch Flächen dabei sind, die andere Dateien gleich beim Laden anlegen.
const holen = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (art, wunsch) {
  return holen.call(this, art, art === '2d' && !this.isConnected ? { willReadFrequently: true, ...wunsch } : wunsch);
};
