import { CONFIG, DEFAULT_SETTINGS } from '../core/Config';
import type { GameSettings, SavedGame } from '../types';
const clamp = (value: unknown, fallback: number, min: number, max: number): number => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
export interface StorageBackend { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export class StorageSystem {
 constructor(private readonly backend: StorageBackend | null) {}
 load(): SavedGame {
  const result: SavedGame = { version: 1, settings: { ...DEFAULT_SETTINGS }, position: { ...CONFIG.spawn } };
  try {
   const raw = this.backend?.getItem(CONFIG.storageKey); if (!raw) return result;
   const data: unknown = JSON.parse(raw); if (!record(data) || data.version !== 1) return result;
   if (record(data.settings)) {
    const s = data.settings, d = DEFAULT_SETTINGS;
    result.settings = { quality: s.quality === 'low' || s.quality === 'high' ? s.quality : 'medium', volume: clamp(s.volume,d.volume,0,1), cameraDistance: clamp(s.cameraDistance,d.cameraDistance,8,20), touchSensitivity: clamp(s.touchSensitivity,d.touchSensitivity,0.5,2), guiScale: clamp(s.guiScale,d.guiScale,0.85,1.25), statusCollapsed: typeof s.statusCollapsed === 'boolean' ? s.statusCollapsed : d.statusCollapsed };
   }
   if (record(data.position)) result.position = { x: clamp(data.position.x,CONFIG.spawn.x,CONFIG.world.minX,CONFIG.world.maxX), z: clamp(data.position.z,CONFIG.spawn.z,CONFIG.world.minZ,CONFIG.world.maxZ) };
  } catch (error) { console.warn('Spielstand konnte nicht gelesen werden; Standardwerte werden verwendet.',error); }
  return result;
 }
 save(settings: GameSettings, position: {x:number;z:number}): void {
  try { this.backend?.setItem(CONFIG.storageKey, JSON.stringify({ version: 1, settings, position: { x: position.x, z: position.z } })); }
  catch (error) { console.warn('Spielstand konnte nicht gespeichert werden.',error); }
 }
 clear(): void { try { this.backend?.removeItem(CONFIG.storageKey); } catch (error) { console.warn('Spielstand konnte nicht gelöscht werden.',error); } }
}
