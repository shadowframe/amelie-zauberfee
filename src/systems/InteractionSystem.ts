import type { Vector3 } from 'three';
import type { InteractiveObject } from '../types';
export class InteractionSystem {
 current: InteractiveObject | null = null;
 constructor(private readonly objects: readonly InteractiveObject[]) {}
 update(position: Vector3): InteractiveObject | null {
  let nearest: InteractiveObject | null = null, nearestDistance = Infinity;
  for (const object of this.objects) {
   const dx = position.x - object.position.x, dz = position.z - object.position.z;
   const distance = dx * dx + dz * dz;
   if (distance <= object.radius * object.radius && distance < nearestDistance) { nearest = object; nearestDistance = distance; }
  }
  this.current = nearest; return nearest;
 }
 execute(position: Vector3): string | null { return this.update(position)?.action() ?? null; }
}
