import type { GameSettings } from '../types';
export const CONFIG = {
 assets: { character: 'assets/models/amelie-chibi.glb', chest: 'assets/models/treasure-chest.glb', tree: 'assets/models/tree.glb', road: 'assets/models/road.glb', stone: 'assets/models/stone.glb', house: 'assets/models/house.glb', houseTeal: 'assets/models/house-teal.glb' },
 chest: { openAngle: -1.12, blendRate: 9, openColor: '#b9a05f' },
 tree: { collisionWidth: 2, collisionDepth: 2 },
 stone: { sizes: [0.8, 0.85, 0.75, 0.65] },
 jump: { velocity: 5.2, gravity: 15 },
 collider: { stepHeight: 0.18, autoJumpHeight: 0.7, autoJumpClearance: 0.16, playerHeight: 1.65, substep: 0.06 },
 movement: { speed: 4, acceleration: 18, deceleration: 24, radius: 0.34, arrivalRadius: 0.12 },
 input: { holdMs: 200, dragThreshold: 9 },
 tiles: { size: 2.4, edge: 0.8 },
 camera: { heightRatio: 0.85, followRate: 6, fov: 45 },
 animation: { blendRate: 12 },
 rendering: { maxDpr: 1.75, maxDelta: 0.05 },
 storageKey: 'amelie-lichtung-v1',
} as const;
export const DEFAULT_SETTINGS: GameSettings = { quality: 'medium', volume: 0.6, cameraDistance: 12, touchSensitivity: 1, guiScale: 1, statusCollapsed: false };
