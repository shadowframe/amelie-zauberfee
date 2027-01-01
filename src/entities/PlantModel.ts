import { Mesh } from 'three';
import type { Group, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

const variants = {
  bush: { root: 'Bush', groups: ['BushSage', 'BushLight'] },
  flowerPatch: { root: 'FlowerPatch', groups: ['FlowersPink', 'FlowersYellow'] },
} as const;

type PlantKind = keyof typeof variants;

/** Owns the Blender-authored variants; all placed clones share its resources. */
export class PlantModel {
  private readonly plant: Object3D;
  private readonly groupNames: readonly [string, string];

  constructor(readonly root: Group, kind: PlantKind) {
    const contract = variants[kind];
    this.groupNames = contract.groups;
    try {
      this.plant = this.node(contract.root);
      for (const name of this.groupNames) {
        const group = this.node(name);
        if (group.parent !== this.plant) throw new Error(`Pflanzen-Asset: „${name}“ muss direkt unter „${contract.root}“ liegen.`);
        let hasMesh = false;
        group.traverse(object => { if (object instanceof Mesh) hasMesh = true; });
        if (!hasMesh) throw new Error(`Pflanzen-Asset: Variante „${name}“ enthält keine Geometrie.`);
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

  static async load(url: string, kind: PlantKind): Promise<PlantModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new PlantModel(gltf.scene, kind);
  }

  clone(alternate = false): Object3D {
    const plant = this.plant.clone();
    for (const [index, name] of this.groupNames.entries()) {
      plant.children.find(child => child.name === name)!.visible = index === Number(alternate);
    }
    return plant;
  }

  dispose(): void { disposeObject(this.root); }

  private node(name: string): Object3D {
    const nodes = this.root.getObjectsByProperty('name', name);
    if (nodes.length !== 1 || nodes[0] instanceof Mesh) {
      throw new Error(`Pflanzen-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
    }
    return nodes[0]!;
  }
}
