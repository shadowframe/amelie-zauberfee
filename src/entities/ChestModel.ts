import { Color, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from '../core/Config';
import { disposeObject } from '../utils/disposeObject';

/** Visual state only; world placement, collision and interaction remain in TestWorld. */
export class ChestModel {
  readonly lid: Object3D;
  private opened = false;
  private readonly shells: { material: MeshStandardMaterial; closed: Color }[] = [];

  constructor(readonly root: Group) {
    try {
      const chest = this.node('TreasureChest');
      const body = this.node('ChestBody');
      this.lid = this.node('Lid');
      if (body.parent !== chest || this.lid.parent !== chest) {
        throw new Error('Truhen-Asset: ChestBody und Lid müssen direkt unter TreasureChest liegen.');
      }
      const materials = new Set<MeshStandardMaterial>();
      root.traverse(object => {
        if (!(object instanceof Mesh)) return;
        object.castShadow = true;
        object.receiveShadow = true;
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (material instanceof MeshStandardMaterial && material.name === 'ChestShell') materials.add(material);
        }
      });
      if (materials.size === 0) throw new Error('Truhen-Asset: Das färbbare Material ChestShell fehlt.');
      for (const material of materials) this.shells.push({ material, closed: material.color.clone() });
    } catch (error) {
      disposeObject(root);
      throw error;
    }
  }

  static async load(url: string): Promise<ChestModel> {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new ChestModel(gltf.scene);
  }

  get isOpen(): boolean { return this.opened; }

  setOpen(open: boolean): void {
    this.opened = open;
    for (const shell of this.shells) {
      if (open) shell.material.color.set(CONFIG.chest.openColor);
      else shell.material.color.copy(shell.closed);
    }
  }

  update(dt: number): void {
    this.lid.rotation.x = MathUtils.damp(this.lid.rotation.x, this.opened ? CONFIG.chest.openAngle : 0, CONFIG.chest.blendRate, Math.max(0, dt));
  }

  reset(): void { this.setOpen(false); this.lid.rotation.x = 0; }
  dispose(): void { disposeObject(this.root); }

  private node(name: string): Object3D {
    const nodes = this.root.getObjectsByProperty('name', name);
    if (nodes.length !== 1 || nodes[0] instanceof Mesh) {
      throw new Error('Truhen-Asset: Ein eindeutiger Pivot „' + name + '“ fehlt.');
    }
    return nodes[0]!;
  }
}
