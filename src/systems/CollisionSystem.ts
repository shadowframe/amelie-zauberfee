import type { Vector3 } from 'three';
import { CONFIG } from '../core/Config';
import { meshBlocks, meshSurface } from './MeshCollision';
import type { Bounds, Obstacle, Point2 } from '../types';
import { DEFAULT_LEVEL, LEVELS, levelBounds } from '../world/levels';
const defaultBounds = levelBounds(LEVELS[DEFAULT_LEVEL]);
/** Swept, axis-separated AABBs. The player has a conservative square footprint. */
export class CollisionSystem {
 constructor(readonly obstacles: readonly Obstacle[], readonly bounds: Bounds = defaultBounds, readonly radius: number = CONFIG.movement.radius) {}
 isWalkable(p: Point2, feet = 0): boolean {
  const r = this.radius, b = this.bounds;
  if (p.x < b.minX + r || p.x > b.maxX - r || p.z < b.minZ + r || p.z > b.maxZ - r) return false;
  return !this.obstacles.some(o => p.x > o.minX - r && p.x < o.maxX + r && p.z > o.minZ - r && p.z < o.maxZ + r
    && (!o.mesh || meshBlocks(o, p.x, p.z, r, feet)));
 }
 surfaceAt(p: Point2, feet: number, reach: number = CONFIG.collider.stepHeight): number {
  let height = 0;
  for (const o of this.obstacles) {
   if (!o.mesh || p.x < o.minX || p.x > o.maxX || p.z < o.minZ || p.z > o.maxZ) continue;
   height = Math.max(height, meshSurface(o, p.x, p.z, feet + reach));
  }
  return height;
 }
 /** Find a low, supported ledge in the direction of a blocked movement. */
 autoStepHeight(p: Point2, dx: number, dz: number, feet: number): number | null {
  const length = Math.hypot(dx, dz);
  if (!length) return null;
  const reach = this.radius * (Math.abs(dx) + Math.abs(dz)) / length + 0.08;
  const probe = { x: p.x + dx / length * reach, z: p.z + dz / length * reach };
  const top = this.surfaceAt(probe, feet, CONFIG.collider.autoJumpHeight);
  if (top <= feet + CONFIG.collider.stepHeight || top > feet + CONFIG.collider.autoJumpHeight) return null;
  return this.isWalkable(probe, top) ? top : null;
 }
 private meshBlocked(x: number, z: number, feet: number): boolean {
  const r = this.radius;
  return this.obstacles.some(o => o.mesh && x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r
    && meshBlocks(o, x, z, r, feet));
 }
 move(position: Vector3, dx: number, dz: number, feet = 0): void {
  // Subdivide only near mesh colliders to avoid crossing thin faces.
  if (this.obstacles.some(o => o.mesh &&
      Math.max(position.x, position.x + dx) + this.radius >= o.minX &&
      Math.min(position.x, position.x + dx) - this.radius <= o.maxX &&
      Math.max(position.z, position.z + dz) + this.radius >= o.minZ &&
      Math.min(position.z, position.z + dz) - this.radius <= o.maxZ)) {
   const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / CONFIG.collider.substep));
   for (let i = 0; i < steps; i++) this.moveStep(position, dx / steps, dz / steps, feet);
  } else this.moveStep(position, dx, dz, feet);
 }
 private moveStep(position: Vector3, dx: number, dz: number, feet: number): void {
  const r = this.radius, b = this.bounds;
  let x = Math.max(b.minX + r, Math.min(b.maxX - r, position.x + dx));
  for (const o of this.obstacles) {
   if (o.mesh) continue;
   if (position.z <= o.minZ - r || position.z >= o.maxZ + r) continue;
   if (dx > 0 && position.x <= o.minX - r && x > o.minX - r) x = Math.min(x, o.minX - r);
   if (dx < 0 && position.x >= o.maxX + r && x < o.maxX + r) x = Math.max(x, o.maxX + r);
  }
  if (this.meshBlocked(x, position.z, feet)) x = position.x;
  position.x = x;
  let z = Math.max(b.minZ + r, Math.min(b.maxZ - r, position.z + dz));
  for (const o of this.obstacles) {
   if (o.mesh) continue;
   if (x <= o.minX - r || x >= o.maxX + r) continue;
   if (dz > 0 && position.z <= o.minZ - r && z > o.minZ - r) z = Math.min(z, o.minZ - r);
   if (dz < 0 && position.z >= o.maxZ + r && z < o.maxZ + r) z = Math.max(z, o.maxZ + r);
  }
  if (this.meshBlocked(x, z, feet)) z = position.z;
  position.z = z;
 }
}
