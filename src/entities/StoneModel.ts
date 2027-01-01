import { Group, InstancedMesh, Matrix4, Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Point2 } from '../types';
import { disposeObject } from '../utils/disposeObject';

export interface StonePlacement extends Point2 { size: number }

/** Owns the geometry and atlas shared by the placed stones. */
export class StoneModel {
  private readonly parts: Mesh[] = [];

  constructor(readonly root: Group) {
    try {
      const stone = this.pivot('Stone');
      const cluster = this.pivot('StoneCluster');
      if (cluster.parent !== stone) throw new Error('Stein-Asset: „StoneCluster“ muss direkt unter „Stone“ liegen.');
      cluster.traverse(object => { if (object instanceof Mesh) this.parts.push(object); });
      if (!this.parts.length) throw new Error('Stein-Asset: „StoneCluster“ enthält keine Geometrie.');
      root.updateMatrixWorld(true);
    } catch (error) {
      disposeObject(root);
      throw error;
    }
  }

  static async load(url: string): Promise<StoneModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new StoneModel(gltf.scene);
  }

  createStones(placements: readonly StonePlacement[]): Group {
    const stones = new Group();
    stones.name = 'Stones';
    const placementMatrix = new Matrix4();
    const instanceMatrix = new Matrix4();
    for (const part of this.parts) {
      const batch = new InstancedMesh(part.geometry, part.material, placements.length);
      batch.name = part.name;
      batch.castShadow = true;
      batch.receiveShadow = true;
      for (const [index, { x, z, size }] of placements.entries()) {
        placementMatrix.makeScale(size, size, size).setPosition(x, 0, z);
        batch.setMatrixAt(index, instanceMatrix.multiplyMatrices(placementMatrix, part.matrixWorld));
      }
      batch.instanceMatrix.needsUpdate = true;
      stones.add(batch);
    }
    return stones;
  }

  dispose(): void { disposeObject(this.root); }

  private pivot(name: string): Object3D {
    const nodes = this.root.getObjectsByProperty('name', name);
    if (nodes.length !== 1 || nodes[0] instanceof Mesh) {
      throw new Error(`Stein-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
    }
    return nodes[0]!;
  }
}
