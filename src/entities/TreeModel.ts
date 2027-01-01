import { Group, Mesh, MeshStandardMaterial } from 'three';
import type { Material, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject } from '../utils/disposeObject';

/** Owns the loaded tree resources; instances share them until this model is disposed. */
export class TreeModel {
  private readonly tree: Object3D;
  private readonly darkerLeaves = new Map<MeshStandardMaterial, MeshStandardMaterial>();

  constructor(readonly root: Group) {
    try {
      this.tree = this.node('Tree');
      const trunk = this.node('Trunk');
      if (trunk.parent !== this.tree) {
        throw new Error('Baum-Asset: Trunk muss direkt unter Tree liegen.');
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

  static async load(url: string): Promise<TreeModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new TreeModel(gltf.scene);
  }

  clone(height: number, darker = false): Object3D {
    const tree = this.tree.clone();
    const trunk = tree.children.find(child => child.name === 'Trunk')!;
    trunk.scale.y *= height / 1.5;
    for (const child of tree.children) {
      if (child !== trunk) child.position.y += height - 1.5;
    }
    if (darker) tree.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const darken = (material: Material): Material => {
        if (!(material instanceof MeshStandardMaterial) || material.name !== 'TreeLeaves') return material;
        let dark = this.darkerLeaves.get(material);
        if (!dark) {
          dark = material.clone();
          dark.color.set('#507e65');
          this.darkerLeaves.set(material, dark);
        }
        return dark;
      };
      object.material = Array.isArray(object.material) ? object.material.map(darken) : darken(object.material);
    });
    return tree;
  }

  dispose(): void {
    for (const material of this.darkerLeaves.values()) material.dispose();
    this.darkerLeaves.clear();
    disposeObject(this.root);
  }

  private node(name: string): Object3D {
    const nodes = this.root.getObjectsByProperty('name', name);
    if (nodes.length !== 1 || nodes[0] instanceof Mesh) {
      throw new Error(`Baum-Asset: Ein eindeutiger Pivot „${name}“ fehlt.`);
    }
    return nodes[0]!;
  }
}
