import { Group, InstancedMesh, Matrix4, Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Point2 } from '../types';
import { disposeObject } from '../utils/disposeObject';

export interface RoadPlacement extends Point2 { rotationY: number }
type RoadTile = 'straight' | 'crossing';

/** Owns the geometry and materials shared by all placed road tiles. */
export class RoadModel {
  private readonly parts: Record<RoadTile, Mesh[]>;

  constructor(readonly root: Group) {
    try {
      const road = this.node('Road');
      this.parts = {
        straight: this.tileParts(road, 'RoadStraight'),
        crossing: this.tileParts(road, 'RoadCrossing'),
      };
      root.updateMatrixWorld(true);
    } catch (error) {
      disposeObject(root);
      throw error;
    }
  }

  static async load(url: string): Promise<RoadModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new RoadModel(gltf.scene);
  }

  createTiles(placements: Readonly<Record<RoadTile, readonly RoadPlacement[]>>): Group {
    const road = new Group();
    road.name = 'Road';
    const tileMatrix = new Matrix4();
    const instanceMatrix = new Matrix4();
    for (const kind of ['straight', 'crossing'] as const) {
      const tiles = placements[kind];
      if (!tiles.length) continue;
      const parts = this.parts[kind];
      const batches = parts.map(mesh => {
        const batch = new InstancedMesh(mesh.geometry, mesh.material, tiles.length);
        batch.name = mesh.name;
        batch.receiveShadow = true;
        road.add(batch);
        return batch;
      });
      for (let index = 0; index < tiles.length; index += 1) {
        const { x, z, rotationY } = tiles[index]!;
        tileMatrix.makeRotationY(rotationY).setPosition(x, 0, z);
        for (let part = 0; part < parts.length; part += 1) {
          instanceMatrix.multiplyMatrices(tileMatrix, parts[part]!.matrixWorld);
          batches[part]!.setMatrixAt(index, instanceMatrix);
        }
      }
      for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
    }
    return road;
  }

  dispose(): void { disposeObject(this.root); }

  private tileParts(road: Object3D, name: string): Mesh[] {
    const tile = this.node(name);
    if (tile.parent !== road) throw new Error(`Straßen-Asset: „${name}“ muss direkt unter „Road“ liegen.`);
    const parts: Mesh[] = [];
    tile.traverse(object => { if (object instanceof Mesh) parts.push(object); });
    if (!parts.length) throw new Error(`Straßen-Asset: „${name}“ enthält keine Geometrie.`);
    return parts;
  }

  private node(name: string): Object3D {
    const nodes = this.root.getObjectsByProperty('name', name);
    if (nodes.length !== 1 || nodes[0] instanceof Mesh) {
      throw new Error(`Straßen-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
    }
    return nodes[0]!;
  }
}
