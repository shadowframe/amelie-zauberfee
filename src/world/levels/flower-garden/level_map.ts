import type { LevelMap } from '../../../types';

// Leere Rasterzellen sind freie, begehbare Grasfläche.
export const levelMap = {
  name: 'Blumengarten',
  rows: [
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
  ],
  spawn: { x: 0, z: 7.2 },
  house: { x: 0, z: 0 },
  houseTeal: { x: 9.2, z: 0 },
  perimeter: 'open',
  ground: { grass: '#c9b579', earth: '#ba8362' },
} satisfies LevelMap;
