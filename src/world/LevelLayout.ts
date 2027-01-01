import type { Group } from 'three';
import { CONFIG } from '../core/Config';
import type { RoadModel, RoadPlacement } from '../entities/RoadModel';
import { placeTiles, type TilePlacer } from './TileMap';

export function placeLevelTiles(
  parent: Group, road: RoadModel, rows: readonly string[],
  objects: { tree: TilePlacer; flowerPatch: TilePlacer; bush: TilePlacer; stone: TilePlacer },
): void {
  const straight: RoadPlacement[] = [];
  const crossing: RoadPlacement[] = [];
  const legend: Record<string, TilePlacer> = {
    '|': (x, z) => straight.push({ x, z, rotationY: 0 }),
    '-': (x, z) => straight.push({ x, z, rotationY: Math.PI / 2 }),
    '+': (x, z) => crossing.push({ x, z, rotationY: 0 }),
    T: objects.tree,
    F: objects.flowerPatch,
    B: objects.bush,
    S: objects.stone,
  };
  placeTiles(rows, CONFIG.tiles.size, legend);
  parent.add(road.createTiles({ straight, crossing }));
}
