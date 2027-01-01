import type { Vector3 } from 'three';
import { CONFIG } from '../core/Config';
import type { Bounds, Obstacle, Point2 } from '../types';
import { DEFAULT_LEVEL, LEVELS, levelBounds } from '../world/levels';
const defaultBounds = levelBounds(LEVELS[DEFAULT_LEVEL]);
/** Swept, axis-separated AABBs. The player has a conservative square footprint. */
export class CollisionSystem {
 constructor(readonly obstacles: readonly Obstacle[], readonly bounds: Bounds = defaultBounds, readonly radius: number = CONFIG.movement.radius) {}
 isWalkable(p: Point2): boolean {
  const r = this.radius, b = this.bounds;
  if (p.x < b.minX + r || p.x > b.maxX - r || p.z < b.minZ + r || p.z > b.maxZ - r) return false;
  return !this.obstacles.some(o => p.x > o.minX - r && p.x < o.maxX + r && p.z > o.minZ - r && p.z < o.maxZ + r);
 }
 move(position: Vector3, dx: number, dz: number): void {
  const r = this.radius, b = this.bounds;
  let x = Math.max(b.minX + r, Math.min(b.maxX - r, position.x + dx));
  for (const o of this.obstacles) {
   if (position.z <= o.minZ - r || position.z >= o.maxZ + r) continue;
   if (dx > 0 && position.x <= o.minX - r && x > o.minX - r) x = Math.min(x, o.minX - r);
   if (dx < 0 && position.x >= o.maxX + r && x < o.maxX + r) x = Math.max(x, o.maxX + r);
  }
  position.x = x;
  let z = Math.max(b.minZ + r, Math.min(b.maxZ - r, position.z + dz));
  for (const o of this.obstacles) {
   if (x <= o.minX - r || x >= o.maxX + r) continue;
   if (dz > 0 && position.z <= o.minZ - r && z > o.minZ - r) z = Math.min(z, o.minZ - r);
   if (dz < 0 && position.z >= o.maxZ + r && z < o.maxZ + r) z = Math.max(z, o.maxZ + r);
  }
  position.z = z;
 }
}
