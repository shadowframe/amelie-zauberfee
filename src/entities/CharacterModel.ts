import { Group, Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

/** Owns one loaded Chibi scene. Simulation never depends on the asset hierarchy. */
export class CharacterModel {
  readonly body: Object3D;
  readonly leftArm: Object3D;
  readonly rightArm: Object3D;
  readonly leftLeg: Object3D;
  readonly rightLeg: Object3D;

  constructor(readonly root: Group) {
    try {
      this.body = this.pivot('Body');
      this.leftArm = this.pivot('LeftArm');
      this.rightArm = this.pivot('RightArm');
      this.leftLeg = this.pivot('LeftLeg');
      this.rightLeg = this.pivot('RightLeg');
      for (const limb of [this.leftArm, this.rightArm, this.leftLeg, this.rightLeg]) {
        if (limb.parent !== this.body) {
          throw new Error(`Chibi-Asset: ${limb.name} muss direkt unter Body liegen.`);
        }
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

  static async load(url: string, onProgress?: (loaded: number, total: number) => void): Promise<CharacterModel> {
    const gltf = await new GLTFLoader().loadAsync(url, event => onProgress?.(event.loaded, event.total));
    return new CharacterModel(gltf.scene);
  }

  private pivot(name: string): Object3D {
    const matches = this.root.getObjectsByProperty('name', name);
    if (matches.length !== 1 || matches[0] instanceof Mesh) {
      throw new Error(`Chibi-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
    }
    return matches[0]!;
  }

  dispose(): void { disposeObject(this.root); }
}
