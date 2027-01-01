import {
  BoxGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import type { BufferGeometry, Material, Scene } from 'three';
import { CONFIG } from '../core/Config';
import type { ChestModel } from '../entities/ChestModel';
import type { TreeModel } from '../entities/TreeModel';
import type { PlantModel } from '../entities/PlantModel';
import type { HedgeModel } from '../entities/HedgeModel';
import type { RoadModel } from '../entities/RoadModel';
import type { StoneModel, StonePlacement } from '../entities/StoneModel';
import type { HouseModel } from '../entities/HouseModel';
import type { Bounds, InteractiveObject, LevelMap, Obstacle, Point2 } from '../types';
import { placeLevelTiles } from './LevelLayout';
import { DEFAULT_LEVEL, LEVELS, levelBounds } from './levels';

export class TestWorld {
  // Simulation systems keep these references while the active level is replaced.
  readonly obstacles: Obstacle[] = [];
  readonly interactables: InteractiveObject[] = [];
  readonly bounds: Bounds;
  private readonly root = new Group();
  private readonly levelMaterials = new Set<MeshStandardMaterial>();
  private readonly box = new BoxGeometry(1, 1, 1);
  private readonly target = new Group();
  private readonly targetMaterial = this.effectMaterial('#d3a44b');
  private readonly sparkle = new Group();
  private readonly sparkleMaterial = this.effectMaterial('#fff3bc');
  private open = false;
  private elapsed = 0;
  private markerTime = -1;
  private sparkleTime = -1;

  constructor(scene: Scene, private readonly chest: ChestModel, private readonly tree: TreeModel,
    private readonly bush: PlantModel, private readonly flowerPatch: PlantModel, private readonly hedge: HedgeModel,
    private readonly road: RoadModel, private readonly stone: StoneModel, level: LevelMap = LEVELS[DEFAULT_LEVEL],
    private readonly house?: HouseModel, private readonly houseTeal?: HouseModel) {
    this.bounds = levelBounds(level);
    this.createTarget();
    this.createSparkle();
    this.buildLevel(level);
    scene.add(this.root);
  }

  loadLevel(level: LevelMap): void {
    this.clearLevel();
    this.reset();
    Object.assign(this.bounds, levelBounds(level));
    this.buildLevel(level);
  }

  private buildLevel(level: LevelMap): void {
    this.root.name = level.name;
    this.createGarden(level);
    this.placeLayout(level.rows);
    if (level.chest) this.createChest(level.chest);
    if (level.house) {
      if (!this.house) throw new Error('Haus-Asset fehlt für dieses Level.');
      this.house.root.position.set(level.house.x, 0, level.house.z);
      this.root.add(this.house.root);
      this.houseObstacle('house', level.house, this.house);
    }
    if (level.houseTeal) {
      if (!this.houseTeal) throw new Error('Türkises Haus-Asset fehlt für dieses Level.');
      // The level already provides ground. Overlapping site planes would flicker.
      this.houseTeal.root.getObjectByName('Site')!.visible = false;
      this.houseTeal.root.position.set(level.houseTeal.x, 0, level.houseTeal.z);
      this.root.add(this.houseTeal.root);
      this.houseObstacle('house-teal', level.houseTeal, this.houseTeal);
    }
    if (level.northMarker) this.createNorthMarker(level.northMarker);
    this.root.add(this.target, this.sparkle);
    this.batchStaticMeshes();
  }

  showTarget(point: Point2): void {
    this.target.position.set(point.x, 0.035, point.z);
    this.target.visible = true;
    this.target.scale.setScalar(1);
    this.targetMaterial.opacity = 0.9;
    this.markerTime = 0;
  }

  hideTarget(): void {
    this.target.visible = false;
    this.markerTime = -1;
  }

  update(dt: number): void {
    const delta = Math.max(0, dt);
    this.elapsed += delta;
    this.chest.update(delta);
    if (this.markerTime >= 0) {
      this.markerTime += delta;
      if (this.markerTime >= 1.4) {
        this.hideTarget();
      } else {
        this.target.scale.setScalar(1 + Math.sin(this.markerTime * 5) * 0.09);
        this.targetMaterial.opacity = 0.9 * Math.min(1, (1.4 - this.markerTime) / 0.45);
      }
    }
    if (this.sparkleTime >= 0) {
      this.sparkleTime += delta;
      this.sparkle.position.y = 1.08 + this.sparkleTime * 0.45;
      this.sparkle.rotation.y = this.elapsed * 1.4;
      this.sparkleMaterial.opacity = Math.max(0, 1 - this.sparkleTime / 1.5);
      if (this.sparkleTime >= 1.5) {
        this.sparkle.visible = false;
        this.sparkleTime = -1;
      }
    }
  }

  reset(): void {
    this.open = false;
    this.elapsed = 0;
    this.chest.reset();
    this.sparkle.visible = false;
    this.sparkleTime = -1;
    this.hideTarget();
  }

  dispose(): void {
    this.root.removeFromParent();
    this.clearLevel();
    this.chest.dispose();
    this.tree.dispose();
    this.bush.dispose();
    this.flowerPatch.dispose();
    this.hedge.dispose();
    this.road.dispose();
    this.stone.dispose();
    this.house?.dispose();
    this.houseTeal?.dispose();
    this.box.dispose();
    this.targetMaterial.dispose();
    this.sparkleMaterial.dispose();
  }

  private clearLevel(): void {
    // Instanced batches and ground materials belong to this layout; the GLBs do not.
    this.root.traverse(object => { if (object instanceof InstancedMesh) object.dispose(); });
    this.root.clear();
    for (const material of this.levelMaterials) material.dispose();
    this.levelMaterials.clear();
    this.obstacles.length = 0;
    this.interactables.length = 0;
  }

  private standard(color: string): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ color, roughness: 0.92 });
    this.levelMaterials.add(material);
    return material;
  }

  private effectMaterial(color: string): MeshBasicMaterial {
    return new MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: DoubleSide });
  }

  private mesh(
    geometry: BufferGeometry, material: Material,
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    parent: Group = this.root,
  ): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** Only root-level static geometry is batched; interactive hierarchies stay mutable. */
  private batchStaticMeshes(): void {
    const groups = new Map<BufferGeometry, Map<Material, Mesh[]>>();
    for (const object of this.root.children) {
      if (!(object instanceof Mesh) || Array.isArray(object.material)) continue;
      let materials = groups.get(object.geometry);
      if (!materials) { materials = new Map(); groups.set(object.geometry, materials); }
      let meshes = materials.get(object.material);
      if (!meshes) { meshes = []; materials.set(object.material, meshes); }
      meshes.push(object);
    }
    for (const [geometry, materials] of groups) {
      for (const [material, meshes] of materials) {
        if (meshes.length < 2) continue;
        const batch = new InstancedMesh(geometry, material, meshes.length);
        batch.castShadow = true;
        batch.receiveShadow = true;
        meshes.forEach((mesh, index) => {
          mesh.updateMatrix();
          batch.setMatrixAt(index, mesh.matrix);
          this.root.remove(mesh);
        });
        batch.instanceMatrix.needsUpdate = true;
        this.root.add(batch);
      }
    }
  }

  private houseObstacle(id: string, position: Point2, house: HouseModel): void {
    const b = house.footprint;
    this.obstacles.push({
      id, minX: position.x + b.minX, maxX: position.x + b.maxX,
      minZ: position.z + b.minZ, maxZ: position.z + b.maxZ,
      ...(house.triangles ? { mesh: { triangles: house.triangles, x: position.x, z: position.z } } : {}),
    });
  }

  private obstacle(id: string, x: number, z: number, width: number, depth: number): void {
    this.obstacles.push({ id, minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
  }

  private createGarden(level: LevelMap): void {
    const grass = this.standard(level.ground.grass);
    const earth = this.standard(level.ground.earth);
    const { minX, maxX, minZ, maxZ } = this.bounds;
    const width = maxX - minX;
    const depth = maxZ - minZ;
    this.mesh(this.box, earth, 0, -0.46, 0, width + 0.15, 0.75, depth + 0.15);
    this.mesh(this.box, grass, 0, -0.11, 0, width, 0.2, depth);

    if (level.perimeter !== 'open') {
      for (const x of [minX + 0.26, maxX - 0.26]) {
        const hedge = this.hedge.clone(0.52, depth, 0.57, depth);
        hedge.position.set(x, 0, 0);
        this.root.add(hedge);
        this.obstacle(`hedge-x-${x}`, x, 0, 0.58, depth);
      }
      for (const z of [minZ + 0.26, maxZ - 0.26]) {
        const hedge = this.hedge.clone(width - 0.52, 0.52, width - 0.52, 0.57);
        hedge.position.set(0, 0, z);
        this.root.add(hedge);
        this.obstacle(`hedge-z-${z}`, 0, z, width - 0.52, 0.58);
      }
    }

    if (!level.plinths?.length) return;
    const cream = this.standard('#f7e7bf');
    for (const cube of level.plinths) {
      const surface = this.standard(cube.color);
      this.mesh(this.box, surface, cube.x, cube.size / 2, cube.z, cube.size, cube.size, cube.size);
      this.mesh(this.box, cream, cube.x, cube.size + 0.008, cube.z, cube.size * 0.61, 0.024, cube.size * 0.61);
      this.mesh(this.box, surface, cube.x, cube.size + 0.025, cube.z, cube.size * 0.44, 0.025, cube.size * 0.44);
      this.obstacle(`cube-${cube.id}`, cube.x, cube.z, cube.size, cube.size);
    }
  }

  private placeLayout(rows: readonly string[]): void {
    const soil = this.standard('#829c75');
    const stones: StonePlacement[] = [];
    const stoneSizes = CONFIG.stone.sizes;
    let treeIndex = 0;
    let flowerIndex = 0;
    let bushIndex = 0;
    placeLevelTiles(this.root, this.road, rows, {
      tree: (x, z) => {
        const index = treeIndex++;
        const height = 1.5 + (index % 3) * 0.25;
        this.mesh(this.box, soil, x, -0.002, z, 2, 0.025, 2);
        const tree = this.tree.clone(height, index % 2 !== 0);
        tree.position.set(x, 0, z);
        this.root.add(tree);
        this.obstacle(`tree-${index}`, x, z, CONFIG.tree.collisionWidth, CONFIG.tree.collisionDepth);
      },
      flowerPatch: (x, z) => {
        this.mesh(this.box, soil, x, -0.002, z, 0.9, 0.025, 0.67);
        const patch = this.flowerPatch.clone(flowerIndex++ % 2 !== 0);
        patch.position.set(x, 0, z);
        this.root.add(patch);
      },
      bush: (x, z) => {
        const index = bushIndex++;
        this.mesh(this.box, soil, x, -0.001, z, 1.05, 0.03, 0.88);
        const bush = this.bush.clone(index % 2 !== 0);
        bush.position.set(x, 0, z);
        this.root.add(bush);
        this.obstacle(`bush-${index}`, x - 0.1, z + 0.04, 1.35, 1.12);
      },
      stone: (x, z) => {
        const index = stones.length;
        const size = stoneSizes[index % stoneSizes.length]!;
        stones.push({ x, z, size });
        this.obstacle(`stone-${index}`, x, z, size * 1.65, size * 1.25);
      },
    });
    if (stones.length) this.root.add(this.stone.createStones(stones));
  }

  private createChest({ x, z }: Point2): void {
    this.chest.root.position.set(x, 0.035, z);
    this.root.add(this.chest.root);
    this.obstacle('chest', x, z, 1.04, 0.86);
    this.interactables.push({
      id: 'chest',
      name: 'Lichttruhe',
      position: new Vector3(x, 0, z),
      radius: 2,
      description: 'Eine kleine Truhe bewahrt ein warmes Licht.',
      action: () => {
        this.open = !this.open;
        this.chest.setOpen(this.open);
        this.sparkleTime = 0;
        this.sparkle.visible = true;
        this.sparkle.position.set(x, 1.08, z);
        this.sparkleMaterial.opacity = 1;
        return this.open
          ? 'Die Lichttruhe öffnet sich. Ein kleiner Lichtfunke tanzt für dich!'
          : 'Die Lichttruhe ist wieder geschlossen. Ihr Licht bleibt bei dir.';
      },
    });
  }

  private createSparkle(): void {
    this.sparkle.visible = false;
    for (let index = 0; index < 5; index += 1) {
      const angle = index * Math.PI * 0.4;
      const bit = this.mesh(this.box, this.sparkleMaterial, Math.cos(angle) * 0.28, Math.sin(angle) * 0.18, Math.sin(angle) * 0.24, 0.055, 0.095, 0.055, this.sparkle);
      bit.castShadow = false;
      bit.receiveShadow = false;
    }
  }

  private createNorthMarker({ x, z }: Point2): void {
    const ink = this.standard('#628c7b');
    const cream = this.standard('#f0e5c9');
    this.mesh(this.box, cream, x, -0.004, z, 1, 0.024, 1);
    const rows = [[0], [-1, 0, 1], [-2, -1, 0, 1, 2], [0], [0]];
    rows.forEach((columns, row) => {
      for (const column of columns) {
        this.mesh(this.box, ink, x + column * 0.125, 0.014, z - 0.35 + row * 0.125, 0.125, 0.018, 0.125);
      }
    });
  }

  private createTarget(): void {
    for (const side of [-1, 1]) {
      this.mesh(this.box, this.targetMaterial, side * 0.32, 0, 0, 0.05, 0.02, 0.69, this.target);
      this.mesh(this.box, this.targetMaterial, 0, 0, side * 0.32, 0.59, 0.02, 0.05, this.target);
    }
    this.mesh(this.box, this.targetMaterial, 0, 0, 0, 0.08, 0.02, 0.08, this.target);
    this.target.traverse(object => {
      if (object instanceof Mesh) { object.castShadow = false; object.receiveShadow = false; object.renderOrder = 2; }
    });
    this.target.visible = false;
  }
}
