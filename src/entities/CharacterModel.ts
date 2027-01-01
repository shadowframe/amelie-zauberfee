import { AnimationClip, Group, Mesh, SkinnedMesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

/** Owns one loaded Chibi scene. Simulation never depends on the asset hierarchy. */
export class CharacterModel {
  readonly body: Object3D;
  readonly leftArm: Object3D;
  readonly rightArm: Object3D;
  readonly leftLeg: Object3D;
  readonly rightLeg: Object3D;
  readonly skeletal: boolean;

  constructor(readonly root: Group, readonly clips: AnimationClip[] = []) {
    try {
      this.skeletal = clips.length > 0;
      if (this.skeletal) {
        const names = new Set(clips.map(clip => clip.name));
        if (names.size !== clips.length) throw new Error('Chibi-Asset: Animationsclip-Namen müssen eindeutig sein.');
        for (const name of ['Idle', 'Walk', 'Action']) {
          if (!names.has(name)) throw new Error(`Chibi-Asset: Der Skelett-Clip „${name}“ fehlt.`);
        }
        let hasSkeleton = false;
        root.traverse(object => {
          if (object instanceof SkinnedMesh && object.skeleton.bones.length > 0) hasSkeleton = true;
        });
        if (!hasSkeleton) throw new Error('Chibi-Asset: Animationsclips benötigen mindestens ein Skin mit Skelett.');
        this.body = root;
        this.leftArm = root;
        this.rightArm = root;
        this.leftLeg = root;
        this.rightLeg = root;
      } else {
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
    return new CharacterModel(gltf.scene, gltf.animations);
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
