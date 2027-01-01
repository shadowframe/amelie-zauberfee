import { describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Raycaster, Scene, Vector3 } from 'three';
import type { Object3D } from 'three';
import { PlantModel } from '../../src/entities/PlantModel';
import { HedgeModel } from '../../src/entities/HedgeModel';
import { TreeModel } from '../../src/entities/TreeModel';
import { ChestModel } from '../../src/entities/ChestModel';
import { RoadModel } from '../../src/entities/RoadModel';
import { StoneModel } from '../../src/entities/StoneModel';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { TestWorld } from '../../src/world/TestWorld';
import { loadScene } from '../helpers/loadScene';

const kinds = [
  { kind: 'bush', root: 'Bush', groups: ['BushSage', 'BushLight'], file: 'bush.glb' },
  { kind: 'flowerPatch', root: 'FlowerPatch', groups: ['FlowersPink', 'FlowersYellow'], file: 'flower-patch.glb' },
] as const;

function meshes(root: Object3D): Mesh[] {
  const result: Mesh[] = [];
  root.traverse(node => { if (node instanceof Mesh) result.push(node); });
  return result;
}

describe.each(kinds)('$root-Asset', ({ kind, root: rootName, groups, file }) => {
  it('verwirft ungültige Gruppen und gibt ihre Ressourcen frei', () => {
    for (const invalid of ['missing', 'duplicate', 'parent', 'mesh', 'empty', 'missing-root', 'duplicate-root']) {
      const root = new Group();
      const plant = new Group(); plant.name = rootName; root.add(plant);
      const first = new Group(); first.name = groups[0]; plant.add(first);
      const second = new Group(); second.name = groups[1]; plant.add(second);
      const geometry = new BoxGeometry();
      const material = new MeshStandardMaterial();
      const geometryDisposed = vi.spyOn(geometry, 'dispose');
      const materialDisposed = vi.spyOn(material, 'dispose');
      first.add(new Mesh(geometry, material)); second.add(new Mesh(geometry, material));
      if (invalid === 'missing') first.name = 'Other';
      if (invalid === 'duplicate') { const extra = new Group(); extra.name = groups[0]; plant.add(extra); }
      if (invalid === 'parent') root.add(first);
      if (invalid === 'mesh') { first.name = 'Other'; first.children[0]!.name = groups[0]; }
      if (invalid === 'empty') second.clear();
      if (invalid === 'missing-root') plant.name = 'Other';
      if (invalid === 'duplicate-root') { const extra = new Group(); extra.name = rootName; root.add(extra); }
      expect(() => new PlantModel(root, kind)).toThrow('Pflanzen-Asset');
      expect(geometryDisposed).toHaveBeenCalledOnce();
      expect(materialDisposed).toHaveBeenCalledOnce();
    }
  });

  it('klont vollständige Varianten unabhängig und teilt die Blender-Ressourcen', async () => {
    const model = new PlantModel(await loadScene(file), kind);
    const a = model.clone();
    const b = model.clone(true);
    for (const [index, name] of groups.entries()) {
      const first = a.children.find(child => child.name === name)!;
      const second = b.children.find(child => child.name === name)!;
      expect(first.visible).toBe(index === 0);
      expect(second.visible).toBe(index === 1);
      expect(meshes(first).length).toBeGreaterThan(0);
      expect(meshes(second)[0]!.geometry).toBe(meshes(first)[0]!.geometry);
      expect(meshes(second)[0]!.material).toBe(meshes(first)[0]!.material);
    }
    const geometry = meshes(a)[0]!.geometry;
    const disposed = vi.spyOn(geometry, 'dispose');
    model.dispose();
    expect(disposed).toHaveBeenCalledOnce();
  });
});

it('platziert begehbare Blumenbeete und blockierende Büsche und Steine auf Kartenkacheln', async () => {
  const scene = new Scene();
  const world = new TestWorld(scene,
    new ChestModel(await loadScene('treasure-chest.glb')),
    new TreeModel(await loadScene('tree.glb')),
    new PlantModel(await loadScene('bush.glb'), 'bush'),
    new PlantModel(await loadScene('flower-patch.glb'), 'flowerPatch'),
    new HedgeModel(await loadScene('hedge.glb')),
    new RoadModel(await loadScene('road.glb')),
    new StoneModel(await loadScene('stone.glb')));
  try {
    const bushes = scene.getObjectsByProperty('name', 'Bush');
    const patches = scene.getObjectsByProperty('name', 'FlowerPatch');
    expect(bushes.map(o => [o.position.x, o.position.z])).toEqual(([
      [4, -4], [-3, -3], [-5, -1], [4, 1], [-2, 4], [2, 5],
    ] as const).map(([column, row]) => [column * 2.4, row * 2.4]));
    expect(patches.map(o => [o.position.x, o.position.z])).toEqual([
      [2, -4], [-2, -3], [4, -1], [-4, 3], [2, 3], [-2, 5],
    ].map(([column, row]) => [column! * 2.4, row! * 2.4]));
    const collision = new CollisionSystem(world.obstacles);
    for (const patch of patches) expect(collision.isWalkable(patch.position)).toBe(true);
    for (const bush of bushes) expect(collision.isWalkable(bush.position)).toBe(false);
    for (const [objects, names] of [[bushes, kinds[0].groups], [patches, kinds[1].groups]] as const) {
      objects.forEach((object, index) => {
        expect(object.children.find(child => child.name === names[0])!.visible).toBe(index % 2 === 0);
        expect(object.children.find(child => child.name === names[1])!.visible).toBe(index % 2 !== 0);
      });
    }
    expect(world.obstacles.filter(o => o.id.startsWith('bush-'))).toEqual(bushes.map((o, index) => ({
      id: `bush-${index}`, minX: o.position.x - 0.1 - 1.35 / 2, maxX: o.position.x - 0.1 + 1.35 / 2,
      minZ: o.position.z + 0.04 - 1.12 / 2, maxZ: o.position.z + 0.04 + 1.12 / 2,
    })));

    scene.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const [x, z, size] of [[7.2, -7.2, 0.8], [-9.6, -2.4, 0.85], [7.2, 4.8, 0.75], [-4.8, 7.2, 0.65]] as const) {
      ray.ray.origin.set(x, 4, z);
      expect(ray.intersectObjects(scene.children)[0]?.point.y).toBeCloseTo(size * 0.75);
      expect(collision.isWalkable({ x, z })).toBe(false);
    }
  } finally { world.dispose(); }
});
