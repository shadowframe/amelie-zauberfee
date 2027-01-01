import { CONFIG } from '../../core/Config';
import type { Bounds, LevelMap } from '../../types';
import { levelMap as clearing } from './clearing/level_map';
import { levelMap as flowerGarden } from './flower-garden/level_map';

export const LEVELS = { clearing, 'flower-garden': flowerGarden };
export type LevelId = keyof typeof LEVELS;
export const DEFAULT_LEVEL: LevelId = 'clearing';
export const LEVEL_IDS = Object.keys(LEVELS) as LevelId[];
export const LEVEL_OPTIONS = LEVEL_IDS.map(id => ({ id, name: LEVELS[id].name }));

export function isLevelId(value: unknown): value is LevelId {
  return typeof value === 'string' && Object.hasOwn(LEVELS, value);
}

export function levelBounds(level: LevelMap): Bounds {
  const { size, edge } = CONFIG.tiles;
  const x = level.rows[0]!.length * size / 2 + edge;
  const z = level.rows.length * size / 2 + edge;
  return { minX: -x, maxX: x, minZ: -z, maxZ: z };
}
