import { describe, expect, it } from 'vitest';
import { placeTiles } from '../../src/world/TileMap';

describe('ASCII-Kachelkarte', () => {
  it('zentriert rechteckige Karten und platziert nur belegte Felder in +X und +Z', () => {
    const placed: [string, number, number][] = [];
    placeTiles(['A..B', '..A.'], 2, {
      A: (x, z) => placed.push(['A', x, z]),
      B: (x, z) => placed.push(['B', x, z]),
    });
    expect(placed).toEqual([['A', -3, -1], ['B', 3, -1], ['A', 1, 1]]);
  });

  it('verwirft leere und nicht rechteckige Karten', () => {
    for (const rows of [[], [''], ['..', '.'], ['.', '']]) {
      expect(() => placeTiles(rows, 1, {})).toThrow('nichtleer und rechteckig');
    }
  });

  it('meldet das unbekannte Zeichen mit Zeile und Spalte', () => {
    expect(() => placeTiles(['...', '.?.'], 1, {})).toThrow('Unbekanntes Kartenzeichen "?" in Zeile 2, Spalte 2.');
  });
});
