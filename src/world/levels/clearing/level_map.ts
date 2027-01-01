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
// Start, Truhe, Würfel und Nordpfeil sind unabhängig vom Raster platziert.
export const levelMap = {
  name: 'Die Lichtung',
  rows: [
    '..T..|..T..',
    '.T...|.F.B.',
    '..BF.|..S.T',
    '.....|.....',
    'BS...|...F.',
    '-----+-----',
    '.....|...B.',
    'T....|..S..',
    '.F.S.|.F..T',
    '.T.B.|..T..',
    '...F.|.B...',
  ],
  spawn: { x: 0, z: 2.5 },
  chest: { x: 2, z: 0 },
  ground: { grass: '#a9bd8f', earth: '#b6a486' },
  plinths: [
    { id: 'sage', x: -3.8, z: 1.7, size: 1.05, color: '#81a69a' },
    { id: 'ochre', x: 4.8, z: 4.6, size: 1.15, color: '#d8ad58' },
    { id: 'coral', x: -4.7, z: -4.1, size: 1.25, color: '#d78f78' },
    { id: 'teal', x: 5.4, z: -4.3, size: 0.95, color: '#4d8d85' },
  ],
  northMarker: { x: 1.85, z: -11.3 },
} satisfies LevelMap;
