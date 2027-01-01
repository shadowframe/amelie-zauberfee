import { Box3, Group, Mesh, Object3D, Vector3 } from 'three';
import type { Bounds, ColliderTriangle } from '../types';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

/** Owns the editable, single-instance cottage and its shared GLB resources. */
export class HouseModel {
  readonly root: Object3D;
  readonly footprint: Bounds;
  readonly triangles?: readonly ColliderTriangle[];

  constructor(private readonly asset: Group) {
    try {
      const houses = asset.getObjectsByProperty('name', 'House');
      if (houses.length !== 1 || houses[0] instanceof Mesh) {
        throw new Error('Haus-Asset: Ein eindeutiger Root-Pivot „House“ fehlt.');
      }
      this.root = houses[0]!;
      for (const name of ['HouseStructure', 'RearVeranda', 'Site']) {
        const pivots = this.root.children.filter(child => child.name === name);
        if (pivots.length !== 1 || pivots[0] instanceof Mesh) {
          throw new Error(`Haus-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
        }
        let hasMesh = false;
        pivots[0]!.traverse(object => { if (object instanceof Mesh) hasMesh = true; });
        if (!hasMesh) throw new Error(`Haus-Asset: Pivot „${name}“ enthält keine Geometrie.`);
      }
      asset.updateMatrixWorld(true);
      const bounds = new Box3();
      const colliders = this.root.getObjectsByProperty('name', 'Collider');
      if (colliders.length > 1 || (colliders.length === 1 &&
          (!(colliders[0] instanceof Mesh) || colliders[0].parent !== this.root))) {
        throw new Error('Haus-Asset: Collider muss ein eindeutiges Mesh direkt unter House sein.');
      }
      const collider = colliders[0];
      if (collider) {
        bounds.expandByObject(collider, true);
        collider.visible = false;
      } else {
        // Older assets without a collider still use the building geometry.
        bounds.expandByObject(this.root.getObjectByName('HouseStructure')!, true);
        bounds.expandByObject(this.root.getObjectByName('RearVeranda')!, true);
      }
      const origin = this.root.getWorldPosition(new Vector3());
      if (collider instanceof Mesh) {
        const geometry = collider.geometry;
        const positions = geometry.getAttribute('position');
        const index = geometry.getIndex();
        if (!positions || (index ? index.count : positions.count) % 3 !== 0) {
          throw new Error('Haus-Asset: Collider benötigt Dreiecke.');
        }
        const triangles: ColliderTriangle[] = [];
        const point = (i: number) => {
          const v = new Vector3().fromBufferAttribute(positions, index ? index.getX(i) : i)
            .applyMatrix4(collider.matrixWorld).sub(origin);
          return { x: v.x, y: v.y, z: v.z };
        };
        for (let i = 0; i < (index ? index.count : positions.count); i += 3) {
          triangles.push({ a: point(i), b: point(i + 1), c: point(i + 2) });
        }
        if (!triangles.length) throw new Error('Haus-Asset: Collider enthält keine Dreiecke.');
        this.triangles = triangles;
      }
      if (bounds.isEmpty()) throw new Error('Haus-Asset: Der Grundriss ist leer.');
      this.footprint = {
        minX: bounds.min.x - origin.x, maxX: bounds.max.x - origin.x,
        minZ: bounds.min.z - origin.z, maxZ: bounds.max.z - origin.z,
      };
    } catch (error) {
      disposeObject(asset);
      throw error;
    }
  }

  static async load(url: string): Promise<HouseModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new HouseModel(gltf.scene);
  }

  dispose(): void { disposeObject(this.asset); }
}
