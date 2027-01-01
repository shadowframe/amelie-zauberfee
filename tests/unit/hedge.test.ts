import { describe, expect, it, vi } from 'vitest';
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three';
import type { Object3D } from 'three';
import { DEFAULT_LEVEL, LEVELS, levelBounds } from '../../src/world/levels';
import { ChestModel } from '../../src/entities/ChestModel';
import { HedgeModel } from '../../src/entities/HedgeModel';
import { PlantModel } from '../../src/entities/PlantModel';
import { RoadModel } from '../../src/entities/RoadModel';
import { StoneModel } from '../../src/entities/StoneModel';
import { TreeModel } from '../../src/entities/TreeModel';
import { TestWorld } from '../../src/world/TestWorld';
import { loadScene } from '../helpers/loadScene';

function meshes(root: Object3D): Mesh[] {
  const result: Mesh[] = [];
  root.traverse(node => { if (node instanceof Mesh) result.push(node); });
  return result;
}

describe('Hecken-Asset', () => {
  it('verwirft ungültige Pivots und gibt Ressourcen frei', () => {
    for (const invalid of ['missing', 'duplicate', 'parent', 'mesh', 'empty', 'missing-root', 'duplicate-root']) {
      const root = new Group();
      const hedge = new Group(); hedge.name = 'Hedge'; root.add(hedge);
      const base = new Group(); base.name = 'HedgeBase'; hedge.add(base);
      const top = new Group(); top.name = 'HedgeTop'; hedge.add(top);
      const geometry = new BoxGeometry();
      const material = new MeshStandardMaterial();
      const geometryDisposed = vi.spyOn(geometry, 'dispose');
      const materialDisposed = vi.spyOn(material, 'dispose');
      base.add(new Mesh(geometry, material)); top.add(new Mesh(geometry, material));
      if (invalid === 'missing') base.name = 'Other';
      if (invalid === 'duplicate') { const extra = new Group(); extra.name = 'HedgeBase'; hedge.add(extra); }
      if (invalid === 'parent') root.add(base);
      if (invalid === 'mesh') { base.name = 'Other'; base.children[0]!.name = 'HedgeBase'; }
      if (invalid === 'empty') top.clear();
      if (invalid === 'missing-root') hedge.name = 'Other';
      if (invalid === 'duplicate-root') { const extra = new Group(); extra.name = 'Hedge'; root.add(extra); }
      expect(() => new HedgeModel(root)).toThrow('Hecken-Asset');
      expect(geometryDisposed).toHaveBeenCalledOnce();
      expect(materialDisposed).toHaveBeenCalledOnce();
    }
  });

  it('platziert unabhängig skalierte Gruppen mit unveränderten Kollisionswerten und geteilten Blender-Ressourcen', async () => {
    const scene = new Scene();
    const hedge = new HedgeModel(await loadScene('hedge.glb'));
    const world = new TestWorld(scene,
      new ChestModel(await loadScene('treasure-chest.glb')),
      new TreeModel(await loadScene('tree.glb')),
      new PlantModel(await loadScene('bush.glb'), 'bush'),
      new PlantModel(await loadScene('flower-patch.glb'), 'flowerPatch'),
      hedge, new RoadModel(await loadScene('road.glb')), new StoneModel(await loadScene('stone.glb')));
    try {
      const { minX, maxX, minZ, maxZ } = levelBounds(LEVELS[DEFAULT_LEVEL]);
      const width = maxX - minX;
      const depth = maxZ - minZ;
      const hedges = scene.getObjectsByProperty('name', 'Hedge');
      expect(hedges.map(o => [o.position.x, o.position.y, o.position.z])).toEqual([
        [minX + 0.26, 0, 0], [maxX - 0.26, 0, 0], [0, 0, minZ + 0.26], [0, 0, maxZ - 0.26],
      ]);
      expect(world.obstacles.filter(o => o.id.startsWith('hedge-'))).toEqual([
        ...[minX + 0.26, maxX - 0.26].map(x => ({ id: `hedge-x-${x}`, minX: x - 0.58 / 2, maxX: x + 0.58 / 2, minZ: -depth / 2, maxZ: depth / 2 })),
        ...[minZ + 0.26, maxZ - 0.26].map(z => ({ id: `hedge-z-${z}`, minX: -(width - 0.52) / 2, maxX: (width - 0.52) / 2, minZ: z - 0.58 / 2, maxZ: z + 0.58 / 2 })),
      ]);
      hedges.forEach((object, index) => {
        const base = object.children.find(child => child.name === 'HedgeBase')!;
        const top = object.children.find(child => child.name === 'HedgeTop')!;
        expect(base.scale.toArray()).toEqual(index < 2 ? [0.52, 1, depth] : [width - 0.52, 1, 0.52]);
        expect(top.scale.toArray()).toEqual(index < 2 ? [0.57, 1, depth] : [width - 0.52, 1, 0.57]);
        for (const [group, height, center] of [[base, 0.66, 0.30], [top, 0.10, 0.65]] as const) {
          const box = new Box3().setFromObject(group);
          expect(box.getSize(new Vector3()).y).toBeCloseTo(height);
          expect(box.getCenter(new Vector3()).y).toBeCloseTo(center);
        }
      });
      const first = meshes(hedges[0]!)[0]!;
      const second = meshes(hedges[1]!)[0]!;
      expect(second.geometry).toBe(first.geometry);
      expect(second.material).toBe(first.material);
      const disposed = vi.spyOn(first.geometry, 'dispose');
      world.dispose();
      expect(disposed).toHaveBeenCalledOnce();
    } finally { if (scene.children.length) world.dispose(); }
  });
});
