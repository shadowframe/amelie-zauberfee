import { Group, Mesh, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

/** Owns the editable, single-instance cottage and its shared GLB resources. */
export class HouseModel {
  readonly root: Object3D;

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
      this.root.updateMatrixWorld(true);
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
