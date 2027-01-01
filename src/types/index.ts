import type { Vector3 } from 'three';
import type { LevelId } from '../world/levels';
export interface Point2 { x: number; z: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }
export interface ColliderPoint { x: number; y: number; z: number }
export interface ColliderTriangle { a: ColliderPoint; b: ColliderPoint; c: ColliderPoint }
export interface MeshCollider { triangles: readonly ColliderTriangle[]; x: number; z: number }
export interface Obstacle extends Bounds { id: string; mesh?: MeshCollider }
export type AnimationState = 'Idle' | 'Walk' | 'Action';
export interface PlayerState { position: Vector3; velocity: Vector3; heading: number; animation: AnimationState }
export interface GameSettings { quality: 'low' | 'medium' | 'high'; volume: number; cameraDistance: number; touchSensitivity: number; guiScale: number; statusCollapsed: boolean }
export interface InteractiveObject { id: string; name: string; position: Vector3; radius: number; description: string; action: () => string }
export interface LevelMap {
  name: string;
  rows: readonly string[];
  spawn: Point2;
  chest?: Point2;
  house?: Point2;
  houseTeal?: Point2;
  perimeter?: 'hedged' | 'open';
  ground: { grass: string; earth: string };
  plinths?: readonly (Point2 & { id: string; size: number; color: string })[];
  northMarker?: Point2;
}
export interface SavedGame { version: 2; settings: GameSettings; level: LevelId; positions: Partial<Record<LevelId, Point2>> }
export interface InputIntent { x: number; z: number; target: Point2 | null; continuous: boolean }
