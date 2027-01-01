import type { GameSettings, Bounds } from '../types';
export const CONFIG = {
 assets: { character: 'assets/models/amelie-chibi.glb', chest: 'assets/models/treasure-chest.glb' },
 chest: { openAngle: -1.12, blendRate: 9, openColor: '#b9a05f' },
 movement: { speed: 4, acceleration: 18, deceleration: 24, radius: 0.34, arrivalRadius: 0.12 },
 input: { holdMs: 200, dragThreshold: 9 },
 world: { minX: -14, maxX: 14, minZ: -14, maxZ: 14 } satisfies Bounds,
 camera: { heightRatio: 0.85, followRate: 6, fov: 45 },
 animation: { actionDuration: 0.65, blendRate: 12 },
 rendering: { maxDpr: 1.75, maxDelta: 0.05 },
 storageKey: 'amelie-lichtung-v1',
 spawn: { x: 0, z: 2.5 },
} as const;
export const DEFAULT_SETTINGS: GameSettings = { quality: 'medium', volume: 0.6, cameraDistance: 12, touchSensitivity: 1, guiScale: 1, statusCollapsed: false };
