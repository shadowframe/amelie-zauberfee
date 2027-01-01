import type { Vector3 } from 'three';
export interface Point2 { x: number; z: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }
export interface Obstacle extends Bounds { id: string }
export type AnimationState = 'Idle' | 'Walk' | 'Action';
export interface PlayerState { position: Vector3; velocity: Vector3; heading: number; animation: AnimationState }
export interface GameSettings { quality: 'low' | 'medium' | 'high'; volume: number; cameraDistance: number; touchSensitivity: number; guiScale: number; statusCollapsed: boolean }
export interface InteractiveObject { id: string; name: string; position: Vector3; radius: number; description: string; action: () => string }
export interface SavedGame { version: 1; settings: GameSettings; position: Point2 }
export interface InputIntent { x: number; z: number; target: Point2 | null; continuous: boolean }
