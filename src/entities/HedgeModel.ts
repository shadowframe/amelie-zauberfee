import { Mesh } from 'three';
import type { Group, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

/** Owns the Blender-authored hedge; placed clones share its resources. */
export class HedgeModel {
  private readonly hedge: Object3D;

  constructor(readonly root: Group) {
    try {
      this.hedge = this.node('Hedge');
      for (const name of ['HedgeBase', 'HedgeTop']) {
        const group = this.node(name);
        if (group.parent !== this.hedge) throw new Error(`Hecken-Asset: „${name}“ muss direkt unter „Hedge“ liegen.`);
        let hasMesh = false;
        group.traverse(object => { if (object instanceof Mesh) hasMesh = true; });
        if (!hasMesh) throw new Error(`Hecken-Asset: „${name}“ enthält keine Geometrie.`);
      }
      root.traverse(object => {
        if (object instanceof Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
    } catch (error) {
      disposeObject(root);
      throw error;
    }
  }

  static async load(url: string): Promise<HedgeModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new HedgeModel(gltf.scene);
  }

  clone(baseWidth: number, baseDepth: number, topWidth: number, topDepth: number): Object3D {
    const hedge = this.hedge.clone();
    hedge.children.find(child => child.name === 'HedgeBase')!.scale.set(baseWidth, 1, baseDepth);
    hedge.children.find(child => child.name === 'HedgeTop')!.scale.set(topWidth, 1, topDepth);
    return hedge;
  }

  dispose(): void { disposeObject(this.root); }

  private node(name: string): Object3D {
    const nodes = this.root.getObjectsByProperty('name', name);
    if (nodes.length !== 1 || nodes[0] instanceof Mesh) {
      throw new Error(`Hecken-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
    }
    return nodes[0]!;
  }
}
