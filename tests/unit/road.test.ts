import { describe, expect, it, vi } from 'vitest';
import { Box3, BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three';
import { ChestModel } from '../../src/entities/ChestModel';
import { HedgeModel } from '../../src/entities/HedgeModel';
import { PlantModel } from '../../src/entities/PlantModel';
import { RoadModel } from '../../src/entities/RoadModel';
import { StoneModel } from '../../src/entities/StoneModel';
import { TreeModel } from '../../src/entities/TreeModel';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { TestWorld } from '../../src/world/TestWorld';
import { loadScene } from '../helpers/loadScene';

function tileBounds(batches: readonly InstancedMesh[], index: number): Box3 {
  const bounds = new Box3(), part = new Box3(), matrix = new Matrix4();
  for (const batch of batches) {
    batch.geometry.computeBoundingBox();
    batch.getMatrixAt(index, matrix);
    bounds.union(part.copy(batch.geometry.boundingBox!).applyMatrix4(matrix));
  }
  return bounds;
}

describe('Straßen-Asset', () => {
  it('verwirft fehlende, doppelte, falsch angeordnete und leere Kachelgruppen und gibt Ressourcen frei', () => {
    for (const invalid of ['missing-root', 'missing', 'duplicate', 'parent', 'mesh', 'empty']) {
      const root = new Group();
      const road = new Group(); road.name = 'Road'; root.add(road);
      const straight = new Group(); straight.name = 'RoadStraight'; road.add(straight);
      const crossing = new Group(); crossing.name = 'RoadCrossing'; road.add(crossing);
      const geometry = new BoxGeometry();
      const material = new MeshStandardMaterial();
      const geometryDisposed = vi.spyOn(geometry, 'dispose');
      const materialDisposed = vi.spyOn(material, 'dispose');
      const crossingMesh = new Mesh(geometry, material);
      straight.add(new Mesh(geometry, material)); crossing.add(crossingMesh);
      if (invalid === 'missing-root') road.name = 'Other';
      if (invalid === 'missing') crossing.name = 'Other';
      if (invalid === 'duplicate') road.add(crossing.clone());
      if (invalid === 'parent') root.add(crossing);
      if (invalid === 'mesh') { crossing.name = 'Other'; crossingMesh.name = 'RoadCrossing'; }
      if (invalid === 'empty') crossing.clear();
      expect(() => new RoadModel(root)).toThrow('Straßen-Asset');
      expect(geometryDisposed).toHaveBeenCalledOnce();
      expect(materialDisposed).toHaveBeenCalledOnce();
    }
  });

  it('setzt die echte Straße mit Kreuzung, gedrehten Geraden und ohne Collider in die Lichtung', async () => {
    const source = await loadScene('road.glb');
    const scene = new Scene();
    const world = new TestWorld(scene,
      new ChestModel(await loadScene('treasure-chest.glb')),
      new TreeModel(await loadScene('tree.glb')),
      new PlantModel(await loadScene('bush.glb'), 'bush'),
      new PlantModel(await loadScene('flower-patch.glb'), 'flowerPatch'),
      new HedgeModel(await loadScene('hedge.glb')),
      new RoadModel(source),
      new StoneModel(await loadScene('stone.glb')));
    const batchDisposed = vi.fn();
    const geometryDisposed = vi.fn();
    try {
      const batches = scene.getObjectByName('Road')!.children.filter(object => object instanceof InstancedMesh);
      const sourceMeshes: Mesh[] = [];
      source.traverse(object => { if (object instanceof Mesh) sourceMeshes.push(object); });
      const straight = batches.filter(batch => batch.count === 20);
      const crossing = batches.filter(batch => batch.count === 1);
      const crossingBounds = tileBounds(crossing, 0);
      expect(crossingBounds.min.x).toBeCloseTo(-1.2);
      expect(crossingBounds.max.x).toBeCloseTo(1.2);
      expect(crossingBounds.min.z).toBeCloseTo(-1.2);
      expect(crossingBounds.max.z).toBeCloseTo(1.2);
      expect(crossingBounds.max.y).toBeCloseTo(0.016, 3);

      const tiles = Array.from({ length: 20 }, (_, index) => tileBounds(straight, index));
      const collision = new CollisionSystem(world.obstacles);
      expect(collision.isWalkable({ x: 0, z: 0 })).toBe(true);
      expect(collision.isWalkable({ x: 2, z: 0 })).toBe(false); // The chest still blocks this tile.
      for (const offset of [-12, -9.6, -7.2, -4.8, -2.4, 2.4, 4.8, 7.2, 9.6, 12]) {
        for (const [x, z] of [[offset, 0], [0, offset]] as const) {
          const center = new Vector3();
          const bounds = tiles.find(tile => {
            tile.getCenter(center);
            return Math.abs(center.x - x) < 0.0001 && Math.abs(center.z - z) < 0.0001;
          })!;
          const size = bounds.getSize(new Vector3());
          expect(size.x).toBeCloseTo(x === 0 ? 2.2 : 2.4);
          expect(size.z).toBeCloseTo(z === 0 ? 2.2 : 2.4);
          expect(bounds.max.y).toBeCloseTo(0.016, 3);
          if (x !== 2.4) expect(collision.isWalkable({ x, z })).toBe(true);
        }
      }

      for (const batch of batches) {
        expect(sourceMeshes.some(mesh => mesh.geometry === batch.geometry && mesh.material === batch.material)).toBe(true);
      }
      const first = straight[0]!;
      first.addEventListener('dispose', batchDisposed);
      first.geometry.addEventListener('dispose', geometryDisposed);
    } finally { world.dispose(); }
    expect(batchDisposed).toHaveBeenCalledOnce();
    expect(geometryDisposed).toHaveBeenCalledOnce();
  });
});
