import { Vector3 } from 'three';
import { CONFIG } from '../core/Config';
import type { PlayerState } from '../types';
/** Simulation only: no meshes, DOM, renderer or input dependencies. */
export class Player {
 readonly state: PlayerState = { position: new Vector3(CONFIG.spawn.x, 0, CONFIG.spawn.z), velocity: new Vector3(), heading: 0, animation: 'Idle' };
 reset(): void { this.state.position.set(CONFIG.spawn.x, 0, CONFIG.spawn.z); this.state.velocity.set(0, 0, 0); this.state.heading = 0; this.state.animation = 'Idle'; }
}
