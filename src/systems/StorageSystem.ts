import { CONFIG, DEFAULT_SETTINGS } from '../core/Config';
import type { Point2, SavedGame } from '../types';
import { DEFAULT_LEVEL, LEVEL_IDS, LEVELS, isLevelId, levelBounds, type LevelId } from '../world/levels';
const clamp = (value: unknown, fallback: number, min: number, max: number): number => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
function readPosition(value: unknown, level: LevelId): Point2 | undefined {
 if (!record(value)) return;
 const { x, z } = value;
 if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return;
 const { minX, maxX, minZ, maxZ } = levelBounds(LEVELS[level]);
 if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return { x, z };
}
export interface StorageBackend { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export class StorageSystem {
 constructor(private readonly backend: StorageBackend | null) {}
 load(): SavedGame {
  const result: SavedGame = { version: 2, settings: { ...DEFAULT_SETTINGS }, level: DEFAULT_LEVEL, positions: {} };
  try {
   const raw = this.backend?.getItem(CONFIG.storageKey); if (!raw) return result;
   const data: unknown = JSON.parse(raw);
   if (!record(data) || (data.version !== 1 && data.version !== 2)) return result;
   if (record(data.settings)) {
    const s = data.settings, d = DEFAULT_SETTINGS;
    result.settings = { quality: s.quality === 'low' || s.quality === 'high' ? s.quality : 'medium', volume: clamp(s.volume,d.volume,0,1), cameraDistance: clamp(s.cameraDistance,d.cameraDistance,8,20), touchSensitivity: clamp(s.touchSensitivity,d.touchSensitivity,0.5,2), guiScale: clamp(s.guiScale,d.guiScale,0.85,1.25), statusCollapsed: typeof s.statusCollapsed === 'boolean' ? s.statusCollapsed : d.statusCollapsed };
   }
   if (data.version === 1) {
    // The single position in a legacy save always belongs to the clearing.
    const position = readPosition(data.position, DEFAULT_LEVEL);
    if (position) result.positions[DEFAULT_LEVEL] = position;
   } else {
    if (isLevelId(data.level)) result.level = data.level;
    if (record(data.positions)) {
     for (const id of LEVEL_IDS) {
      const position = readPosition(data.positions[id], id);
      if (position) result.positions[id] = position;
     }
    }
   }
  } catch (error) { console.warn('Spielstand konnte nicht gelesen werden; Standardwerte werden verwendet.',error); }
  return result;
 }
 save(game: SavedGame): void {
  try { this.backend?.setItem(CONFIG.storageKey, JSON.stringify(game)); }
  catch (error) { console.warn('Spielstand konnte nicht gespeichert werden.',error); }
 }
 clear(): void { try { this.backend?.removeItem(CONFIG.storageKey); } catch (error) { console.warn('Spielstand konnte nicht gelöscht werden.',error); } }
}
