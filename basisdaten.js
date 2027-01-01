/* Feldflugplatz für den Koop-Auftrag „Zielperson". Alle Modelle stammen aus Olivers Bauapp (modelle/basis).
   Koordinaten: u quer zur Blickrichtung der Fernstellung, v zu ihr hin (Meter). r = Drehung in Grad (0 = Vorderseite zur Fernstellung).
   k = Kästen, die Kugeln aufhalten: [x, z im Modell, Breite, Tiefe, Höhe]. Ohne k gilt BASIS_MASS, ohne beides fliegt die Kugel durch. */
export const BASIS_MASS = { panzer: [2.3, 5.6, 2.6], lkw: [2.5, 7, 3], heli: [2, 6.4, 2.3], munkiste: [1, .7, .7] };
export const ZAUN = { R: 75, B: 3.6, TOR: 7 }; /* Zaun rund um den Platz, Tor bei der Schranke */
export const ANLAGE = [
  { d: 'flugplatz', u: -30, v: -8, k: [[-15, -5, 11, 9, 5], [15.8, -6.2, 6, 6, 18.5], [1.5, 1.2, 2.6, 18, 3.1, .8], [8.8, -1.2, 3.6, 5, 2.3]] },
  { d: 'hangar', u: 24, v: -10, k: [[-4, -2.5, 17, 11, 5.8], [9.4, -1.5, 2.6, 11, 2.9, .7]] },
  { d: 'stellung', u: -58, v: 22, r: 25, k: [[-6.2, -3.5, 3, 7, 2.5], [8.4, -1.5, 3, 4, 2.9]] }, { d: 'stellung', u: 60, v: 4, r: -25, k: [[-6.2, -3.5, 3, 7, 2.5], [8.4, -1.5, 3, 4, 2.9]] },
  { d: 'heli', u: 2, v: 12, r: 90 },
  { d: 'panzer', u: 50, v: 9, r: -60 }, { d: 'panzer', u: -14, v: -32, r: 90 },
  { d: 'lkw', u: 14, v: -30, r: 90 }, { d: 'lkw', u: 23, v: -30, r: 90 },
  { d: 'sandsack', u: -5, v: -60, r: 180 }, { d: 'sandsack', u: 5, v: -60, r: 180 }, { d: 'sandsack', u: -38, v: 15 }, { d: 'sandsack', u: 40, v: 15 },
  { d: 'schranke', u: 0, v: -64 }, { d: 'beton', u: -9, v: -64 }, { d: 'beton', u: 9, v: -64 }, { d: 'sperre', u: -15, v: -67 }, { d: 'sperre', u: 15, v: -67 },
  { d: 'flak', u: -20, v: 42 }, { d: 'flak', u: 30, v: 43 }, { d: 'mg', u: -37, v: 16.5 }, { d: 'mg', u: 41, v: 16.5 },
  { d: 'munkiste', u: 12, v: 1, r: 20 }, { d: 'munkiste', u: 43, v: -1, r: -15 }, { d: 'munkiste', u: -7, v: -15 }, { d: 'munkiste', u: -22, v: 40, r: 40 }, { d: 'munkiste', u: 32, v: 41, r: -30 }, { d: 'munkiste', u: 18, v: -25, r: 10 },
  { d: 'laterne', u: -8, v: 4 }, { d: 'laterne', u: 6, v: -22 }, { d: 'laterne', u: 44, v: 2 }, { d: 'laterne', u: -52, v: 5 },
  { d: 'mast', u: -62, v: -30 }, { d: 'mast', u: 62, v: -34 }, { d: 'mast', u: 0, v: -70, r: 90 },
];
// Beläge auf dem Boden: [u, v, Länge in u, Breite in v, Art]
export const FLAECHEN = [[0, 30, 134, 12, 'bahn'], [0, 12, 96, 12, 'beton'], [-44, 21, 9, 8, 'beton'], [44, 21, 9, 8, 'beton'], [0, -42, 5, 46, 'weg'], [10, -26, 40, 5, 'weg']];
export const ZP = {
  SCHUSS: 5, MITTE: 4,
  // Weg des Offiziers: [u, v, Pause in Sekunden, 1 = geht dort ins Gebäude]. Die Enden sind seine Verstecke.
  ROUTE: [[-45.8, -9.5, 14, 1], [-40, 4, 0, 0], [-30, 5, 10, 0], [-12, 8, 0, 0], [-7, 14, 9, 0], [16, 4, 8, 0], [34, 3, 9, 0], [44, 6, 7, 0], [20, -1.4, 14, 1]],
  // Wachen: ein Punkt = Posten [u, v, Blickrichtung], mehrere = Streife [u, v, Pause, 0]
  WACHEN: [
    [[-4, -58, 180]], [[4, -58, 180]], [[-56, 24, 20]], [[58, 8, -20]], [[-20, 40, 0]], [[30, 41, 0]], [[-42, -8, 0]],
    [[-36, 10, 3, 0], [40, 12, 3, 0], [40, 18, 2, 0], [-36, 17, 2, 0]],
    [[-30, -30, 4, 0], [40, -32, 4, 0], [56, -20, 3, 0], [40, -32, 2, 0]],
    [[38, 5, 3, 0], [30, 7, 8, 0], [36, 2, 6, 0]],
    [[-26, 0, 9, 0], [-34, 2, 7, 0]],
    [[-50, 26, 4, 0], [50, 26, 4, 0]],
    [[18, -26, 10, 0], [12, -24, 6, 0]],
  ],
  DECKUNG: [[-56, 24], [58, 8], [-5, -58], [-20, 40], [30, 41], [-15, -20], [24, -22], [50, 10]],
};
