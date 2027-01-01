import { Vector3 } from 'three';
import type { PlayerState, Point2 } from '../types';
import { DEFAULT_LEVEL, LEVELS } from '../world/levels';
const defaultSpawn = LEVELS[DEFAULT_LEVEL].spawn;
/** Simulation only: no meshes, DOM, renderer or input dependencies. */
export class Player {
 readonly state: PlayerState = { position: new Vector3(defaultSpawn.x, 0, defaultSpawn.z), velocity: new Vector3(), heading: 0, animation: 'Idle' };
 reset(spawn: Point2): void { this.state.position.set(spawn.x, 0, spawn.z); this.state.velocity.set(0, 0, 0); this.state.heading = 0; this.state.animation = 'Idle'; }
}
