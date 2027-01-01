import { CONFIG } from '../core/Config';
import type { InputIntent, PlayerState } from '../types';
import type { CollisionSystem } from './CollisionSystem';
export class MovementSystem {
 speed = 0;
 autoJumpTarget: number | null = null;
 constructor(private readonly collision: CollisionSystem) {}
 stop(state: PlayerState): void { state.velocity.set(0, 0, 0); this.speed = 0; }
 /** Returns true when a tap destination was reached or blocked (no pathfinding). */
 update(state: PlayerState, input: InputIntent, dt: number, feet = 0): boolean {
  this.autoJumpTarget = null;
  if (dt <= 0) return false;
  let x = input.x, z = input.z, distance = Infinity;
  const keyboard = x !== 0 || z !== 0;
  if (!keyboard && input.target) { x = input.target.x - state.position.x; z = input.target.z - state.position.z; distance = Math.hypot(x, z); }
  const length = Math.hypot(x, z);
  if (input.target && !keyboard && distance <= CONFIG.movement.arrivalRadius) { this.stop(state); return !input.continuous; }
  let desiredSpeed: number = length > 0 ? CONFIG.movement.speed : 0;
  if (distance < Infinity) desiredSpeed = Math.min(desiredSpeed, Math.sqrt(2 * CONFIG.movement.deceleration * distance));
  const vx = length ? x / length * desiredSpeed : 0, vz = length ? z / length * desiredSpeed : 0;
  const changeX = vx - state.velocity.x, changeZ = vz - state.velocity.z;
  const change = Math.hypot(changeX, changeZ);
  const limit = (desiredSpeed ? CONFIG.movement.acceleration : CONFIG.movement.deceleration) * dt;
  const blend = change > limit ? limit / change : 1;
  state.velocity.x += changeX * blend; state.velocity.z += changeZ * blend;
  let dx = state.velocity.x * dt, dz = state.velocity.z * dt;
  const step = Math.hypot(dx, dz);
  if (step > distance) { dx = x; dz = z; }
  const beforeX = state.position.x, beforeZ = state.position.z;
  this.collision.move(state.position, dx, dz, feet);
  const actualX = state.position.x - beforeX, actualZ = state.position.z - beforeZ;
  if (Math.hypot(dx - actualX, dz - actualZ) > 1e-5) {
   this.autoJumpTarget = this.collision.autoStepHeight(state.position, dx - actualX, dz - actualZ, feet);
  }
  this.speed = Math.hypot(actualX, actualZ) / dt;
  state.velocity.set(actualX / dt, 0, actualZ / dt);
  if (this.speed > 0.02) {
   const target = Math.atan2(actualX, actualZ);
   const angle = Math.atan2(Math.sin(target - state.heading), Math.cos(target - state.heading));
   state.heading += angle * (1 - Math.exp(-14 * dt));
  }
  return this.autoJumpTarget === null && !keyboard && !input.continuous && input.target !== null && this.speed < 0.001;
 }
}
