import { describe, expect, it, vi } from 'vitest';
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three';
import { TreeModel } from '../../src/entities/TreeModel';
import { ChestModel } from '../../src/entities/ChestModel';
import { PlantModel } from '../../src/entities/PlantModel';
import { HedgeModel } from '../../src/entities/HedgeModel';
import { RoadModel } from '../../src/entities/RoadModel';
import { StoneModel } from '../../src/entities/StoneModel';
import { TestWorld } from '../../src/world/TestWorld';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { loadScene } from '../helpers/loadScene';

function hierarchy(): { root: Group; tree: Group; trunk: Group } {
  const root = new Group();
  const tree = new Group(); tree.name = 'Tree'; root.add(tree);
  const trunk = new Group(); trunk.name = 'Trunk'; tree.add(trunk);
  return { root, tree, trunk };
}

describe('Baum-Asset', () => {
  it('verwirft fehlende, doppelte und falsch angeordnete Pivots und gibt Ressourcen frei', () => {
    for (const invalid of ['missing', 'duplicate', 'parent', 'mesh', 'missing-root', 'duplicate-root']) {
      const { root, tree, trunk } = hierarchy();
      const geometry = new BoxGeometry();
      const material = new MeshStandardMaterial();
      const geometryDisposed = vi.spyOn(geometry, 'dispose');
      const materialDisposed = vi.spyOn(material, 'dispose');
      const mesh = new Mesh(geometry, material); tree.add(mesh);
      if (invalid === 'missing') tree.remove(trunk);
      if (invalid === 'duplicate') { const extra = new Group(); extra.name = 'Trunk'; tree.add(extra); }
      if (invalid === 'parent') { tree.remove(trunk); root.add(trunk); }
      if (invalid === 'mesh') { tree.remove(trunk); mesh.name = 'Trunk'; }
      if (invalid === 'missing-root') tree.name = 'Other';
      if (invalid === 'duplicate-root') { const extra = new Group(); extra.name = 'Tree'; root.add(extra); }
      expect(() => new TreeModel(root)).toThrow('Baum-Asset');
      expect(geometryDisposed).toHaveBeenCalledOnce();
      expect(materialDisposed).toHaveBeenCalledOnce();
    }
  });

  it('platziert echte Klone auf den Baumkacheln, schützt vor Kronenüberschneidungen und teilt Ressourcen', async () => {
    const tree = new TreeModel(await loadScene('tree.glb'));
    const chest = new ChestModel(await loadScene('treasure-chest.glb'));
    const scene = new Scene();
    const bush = new PlantModel(await loadScene('bush.glb'), 'bush');
    const flowerPatch = new PlantModel(await loadScene('flower-patch.glb'), 'flowerPatch');
    const hedge = new HedgeModel(await loadScene('hedge.glb'));
    const road = new RoadModel(await loadScene('road.glb'));
    const stone = new StoneModel(await loadScene('stone.glb'));
    const world = new TestWorld(scene, chest, tree, bush, flowerPatch, hedge, road, stone);
    try {
      const trees = scene.getObjectsByProperty('name', 'Tree');
      expect(trees).toHaveLength(8);
      expect(trees.map(object => [object.position.x, object.position.z])).toEqual([
        [-3, -5], [3, -5], [-4, -4], [5, -3], [-5, 2], [5, 3], [-4, 4], [3, 4],
      ].map(([column, row]) => [column! * 2.4, row! * 2.4]));
      expect(trees.map(object => object.getObjectByName('Trunk')!.scale.y)).toEqual([
        1, 1.75 / 1.5, 2 / 1.5, 1, 1.75 / 1.5, 2 / 1.5, 1, 1.75 / 1.5,
      ]);
      expect(trees.map(object => object.getObjectByName('Crown')!.position.y)).toEqual([0, 0.25, 0.5, 0, 0.25, 0.5, 0, 0.25]);
      const obstacles = world.obstacles.filter(obstacle => obstacle.id.startsWith('tree-'));
      expect(obstacles).toHaveLength(trees.length);
      scene.updateMatrixWorld(true);
      trees.forEach((object, index) => {
        const obstacle = obstacles[index]!;
        const crown = new Box3().setFromObject(object.getObjectByName('Crown')!);
        expect(obstacle.minX).toBeLessThanOrEqual(crown.min.x + 1e-5);
        expect(obstacle.maxX).toBeGreaterThanOrEqual(crown.max.x - 1e-5);
        expect(obstacle.minZ).toBeLessThanOrEqual(crown.min.z + 1e-5);
        expect(obstacle.maxZ).toBeGreaterThanOrEqual(crown.max.z - 1e-5);
        const collision = new CollisionSystem([obstacle], { minX: -100, maxX: 100, minZ: -100, maxZ: 100 });
        const r = collision.radius;
        for (const [x, z, dx, dz] of [
          [obstacle.minX - r - 2, object.position.z, 3, 0],
          [obstacle.maxX + r + 2, object.position.z, -3, 0],
          [object.position.x, obstacle.minZ - r - 2, 0, 3],
          [object.position.x, obstacle.maxZ + r + 2, 0, -3],
        ] as const) {
          const position = new Vector3(x, 0, z);
          collision.move(position, dx, dz);
          expect(collision.isWalkable(position)).toBe(true);
          if (dx > 0) expect(position.x + r).toBeCloseTo(obstacle.minX);
          if (dx < 0) expect(position.x - r).toBeCloseTo(obstacle.maxX);
          if (dz > 0) expect(position.z + r).toBeCloseTo(obstacle.minZ);
          if (dz < 0) expect(position.z - r).toBeCloseTo(obstacle.maxZ);
        }
        expect(collision.isWalkable({ x: obstacle.minX - r + 0.01, z: object.position.z })).toBe(false);
      });
      const meshes = (object: typeof trees[number]) => { const result: Mesh[] = []; object.traverse(node => { if (node instanceof Mesh) result.push(node); }); return result; };
      expect(meshes(trees[0]!)[0]!.geometry).toBe(meshes(trees[1]!)[0]!.geometry);
      const leaves = (object: typeof trees[number]) => meshes(object).flatMap(mesh =>
        Array.isArray(mesh.material) ? mesh.material : [mesh.material],
      ).find(material => material.name === 'TreeLeaves') as MeshStandardMaterial;
      expect(leaves(trees[0]!).color.getHexString()).toBe('7a9e70');
      expect(leaves(trees[1]!).color.getHexString()).toBe('507e65');
      expect(leaves(trees[1]!)).toBe(leaves(trees[3]!));
      const geometry = meshes(trees[0]!)[0]!.geometry;
      const disposed = vi.spyOn(geometry, 'dispose');
      const darkDisposed = vi.spyOn(leaves(trees[1]!), 'dispose');
      world.dispose();
      expect(disposed).toHaveBeenCalledOnce();
      expect(darkDisposed).toHaveBeenCalledOnce();
    } finally {
      if (scene.children.length) world.dispose();
    }
  });
});
