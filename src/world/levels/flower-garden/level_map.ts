import type { LevelMap } from '../../../types';

// ASCII-Karte: eine Kachel pro Zeichen, alle Zeilen gleich lang.
// Von links nach rechts wächst X, von oben (Norden) nach unten wächst Z.
// . = freie Grasfläche (begehbar)
// | = gerade Straße entlang Z (begehbar)
// - = gerade Straße entlang X (begehbar)
// + = Vierwegekreuzung (begehbar)
// T = Baum (Kollision einschließlich Krone)
// F = Blumenbeet (begehbar)
// B = Busch (Kollision)
// S = Steingruppe (Kollision)
// Die Mittelachse zwischen beiden Längsstraßen führt vom Start zur Truhe.
// Start und Truhe sind unabhängig vom Raster platziert.
export const levelMap = {
  name: 'Blumengarten',
  rows: [
    'T.F|F...F|F.B',
    '.BF|.F.F.|FS.',
    'S.F|.T.B.|F.T',
    'FF.|.F.F.|.FF',
    '---+-----+---',
    '.FF|.F.F.|FF.',
    'B.F|.S.T.|F.S',
    '.TF|.F.F.|FB.',
    'F.S|F...F|F.T',
  ],
  spawn: { x: 0, z: 4.8 },
  chest: { x: 0, z: -2.4 },
  ground: { grass: '#c9b579', earth: '#ba8362' },
} satisfies LevelMap;
