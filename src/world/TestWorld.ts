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
import type { InteractiveObject, Obstacle, Point2 } from '../types';

export class TestWorld {
  readonly obstacles: Obstacle[] = [];
  readonly interactables: InteractiveObject[] = [];
  private readonly root = new Group();
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly box = this.geometry(new BoxGeometry(1, 1, 1));
  private readonly target = new Group();
  private readonly targetMaterial = this.basic('#d3a44b', true);
  private readonly sparkle = new Group();
  private readonly sparkleMaterial = this.basic('#fff3bc', true);
  private open = false;
  private elapsed = 0;
  private markerTime = -1;
  private sparkleTime = -1;

  constructor(scene: Scene, private readonly chest: ChestModel) {
    this.root.name = 'Die Lichtung';
    scene.add(this.root);
    this.createGarden();
    this.createChest();
    this.createNorthMarker();
    this.createTarget();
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
    this.chest.dispose();
    this.root.removeFromParent();
    this.root.traverse(object => { if (object instanceof InstancedMesh) object.dispose(); });
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.clear();
    this.materials.clear();
    this.root.clear();
    this.obstacles.length = 0;
    this.interactables.length = 0;
  }

  private geometry<T extends BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  private standard(color: string): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ color, roughness: 0.92 });
    this.materials.add(material);
    return material;
  }

  private basic(color: string, transparent = false): MeshBasicMaterial {
    const material = new MeshBasicMaterial({ color, transparent, depthWrite: !transparent, side: DoubleSide });
    this.materials.add(material);
    return material;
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

  private obstacle(id: string, x: number, z: number, width: number, depth: number): void {
    this.obstacles.push({ id, minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
  }

  private createGarden(): void {
    const grass = this.standard('#a9bd8f');
    const earth = this.standard('#b6a486');
    const soil = this.standard('#829c75');
    const path = this.standard('#e7d9b8');
    const pathEdge = this.standard('#f0e5c9');
    const hedge = this.standard('#658b73');
    const hedgeTop = this.standard('#769d7c');
    const stone = this.standard('#a8b5a6');
    const lightStone = this.standard('#ccd0b8');
    const wood = this.standard('#967354');
    const leaf = this.standard('#507e65');
    const leafLight = this.standard('#7a9e70');
    const leafSage = this.standard('#92ae82');
    const flower = this.standard('#e6aa86');
    const yellow = this.standard('#e4c46c');
    const cream = this.standard('#f7e7bf');
    const { minX, maxX, minZ, maxZ } = CONFIG.world;
    const width = maxX - minX;
    const depth = maxZ - minZ;
    this.mesh(this.box, earth, 0, -0.46, 0, width + 0.15, 0.75, depth + 0.15);
    this.mesh(this.box, grass, 0, -0.11, 0, width, 0.2, depth);
    this.mesh(this.box, path, 0, -0.001, 0, 2.7, 0.03, 25.8);
    this.mesh(this.box, path, 0, 0, 0, 23.8, 0.032, 2.35);
    for (const x of [-1.4, 1.4]) this.mesh(this.box, pathEdge, x, 0.006, 0, 0.10, 0.04, 25.7);
    for (const z of [-1.23, 1.23]) {
      this.mesh(this.box, pathEdge, -6.65, 0.006, z, 10.4, 0.04, 0.10);
      this.mesh(this.box, pathEdge, 6.65, 0.006, z, 10.4, 0.04, 0.10);
    }
    for (let index = 0; index < 8; index += 1) {
      const z = -8.7 + index * 2.4;
      if (Math.abs(z) < 1.8 || Math.abs(z - CONFIG.spawn.z) < 0.8) continue;
      this.mesh(this.box, pathEdge, 0, 0.02, z, 1, 0.035, 0.75);
    }

    for (const x of [minX + 0.26, maxX - 0.26]) {
      this.mesh(this.box, hedge, x, 0.30, 0, 0.52, 0.66, depth);
      this.mesh(this.box, hedgeTop, x, 0.65, 0, 0.57, 0.10, depth);
      this.obstacle(`hedge-x-${x}`, x, 0, 0.58, depth);
    }
    for (const z of [minZ + 0.26, maxZ - 0.26]) {
      this.mesh(this.box, hedge, 0, 0.30, z, width - 0.52, 0.66, 0.52);
      this.mesh(this.box, hedgeTop, 0, 0.65, z, width - 0.52, 0.10, 0.57);
      this.obstacle(`hedge-z-${z}`, 0, z, width - 0.52, 0.58);
    }

    const treePositions = [
      [-10.7, -9.1], [-6.9, -11.2], [6.8, -10.8], [10.8, -6.8],
      [-11, 3.9], [-8.9, 9.5], [7, 10.4], [11.1, 6.9],
    ] as const;
    treePositions.forEach(([x, z], index) => {
      const height = 1.5 + (index % 3) * 0.25;
      this.mesh(this.box, soil, x, -0.002, z, 2, 0.025, 2);
      this.mesh(this.box, wood, x, height / 2, z, 0.35, height, 0.35);
      this.mesh(this.box, index % 2 === 0 ? leafLight : leaf, x, height + 0.5, z, 2, 1.5, 2);
      this.mesh(this.box, leafSage, x - 0.25, height + 1.5, z, 1.5, 0.75, 1.5);
      this.obstacle(`tree-${index}`, x, z, 0.42, 0.42);
    });

    const bushes = [[-7.9, -7.7], [-11.4, -2.7], [9, -9], [10.3, 3.2], [-5.5, 9.7], [4.1, 10.9]] as const;
    bushes.forEach(([x, z], index) => {
      this.mesh(this.box, soil, x, -0.001, z, 1.05, 0.03, 0.88);
      this.mesh(this.box, index % 2 ? leafLight : leafSage, x, 0.375, z, 1.25, 0.75, 1);
      this.mesh(this.box, leaf, x - 0.25, 0.75, z, 0.75, 0.5, 0.75);
      this.obstacle(`bush-${index}`, x - 0.1, z + 0.04, 1.35, 1.12);
    });

    const rocks = [[-8.8, -3.2, 0.85], [8, 5.2, 0.75], [-5.2, 6.4, 0.65], [6.9, -7.1, 0.8]] as const;
    rocks.forEach(([x, z, size], index) => {
      this.mesh(this.box, stone, x, size * 0.375, z, size * 1.5, size * 0.75, size);
      this.obstacle(`stone-${index}`, x, z, size * 1.65, size * 1.25);
      this.mesh(this.box, lightStone, x + size * 0.85, 0.12, z + size * 0.48, 0.25, 0.20, 0.28);
    });

    const cubes = [
      { id: 'sage', x: -3.8, z: 1.7, size: 1.05, color: '#81a69a' },
      { id: 'ochre', x: 4.8, z: 4.6, size: 1.15, color: '#d8ad58' },
      { id: 'coral', x: -4.7, z: -4.1, size: 1.25, color: '#d78f78' },
      { id: 'teal', x: 5.4, z: -4.3, size: 0.95, color: '#4d8d85' },
    ];
    for (const cube of cubes) {
      const surface = this.standard(cube.color);
      this.mesh(this.box, surface, cube.x, cube.size / 2, cube.z, cube.size, cube.size, cube.size);
      this.mesh(this.box, cream, cube.x, cube.size + 0.008, cube.z, cube.size * 0.61, 0.024, cube.size * 0.61);
      this.mesh(this.box, surface, cube.x, cube.size + 0.025, cube.z, cube.size * 0.44, 0.025, cube.size * 0.44);
      this.obstacle(`cube-${cube.id}`, cube.x, cube.z, cube.size, cube.size);
    }

    const patches = [[-5.8, -8], [4, -9.1], [-8.5, 6.2], [10.3, -3.2], [3.7, 8.3], [-3.9, 10.9]] as const;
    patches.forEach(([x, z], index) => {
      this.mesh(this.box, soil, x, -0.002, z, 0.9, 0.025, 0.67);
      for (let stem = 0; stem < 5; stem += 1) {
        const px = x + (stem % 3 - 1) * 0.25;
        const pz = z + (Math.floor(stem / 3) - 0.5) * 0.25;
        const height = 0.25 + (stem % 2) * 0.25;
        this.mesh(this.box, leaf, px, height / 2, pz, 0.06, height, 0.06);
        this.mesh(this.box, index % 2 ? yellow : flower, px, height + 0.06, pz, 0.18, 0.18, 0.18);
      }
    });
  }

  private createChest(): void {
    this.chest.root.position.set(2, 0.035, 0);
    this.root.add(this.chest.root);
    this.obstacle('chest', 2, 0, 1.04, 0.86);
    this.interactables.push({
      id: 'chest',
      name: 'Lichttruhe',
      position: new Vector3(2, 0, 0),
      radius: 2,
      description: 'Eine kleine Truhe bewahrt das warme Licht der Lichtung.',
      action: () => {
        this.open = !this.open;
        this.chest.setOpen(this.open);
        this.sparkleTime = 0;
        this.sparkle.visible = true;
        this.sparkle.position.set(2, 1.08, 0);
        this.sparkleMaterial.opacity = 1;
        return this.open
          ? 'Die Lichttruhe öffnet sich. Ein kleiner Lichtfunke tanzt für dich!'
          : 'Die Lichttruhe ist wieder geschlossen. Ihr Licht bleibt bei dir.';
      },
    });
    this.sparkle.position.set(2, 1.08, 0);
    this.sparkle.visible = false;
    this.root.add(this.sparkle);
    for (let index = 0; index < 5; index += 1) {
      const angle = index * Math.PI * 0.4;
      const bit = this.mesh(this.box, this.sparkleMaterial, Math.cos(angle) * 0.28, Math.sin(angle) * 0.18, Math.sin(angle) * 0.24, 0.055, 0.095, 0.055, this.sparkle);
      bit.castShadow = false;
      bit.receiveShadow = false;
    }
  }

  private createNorthMarker(): void {
    const ink = this.standard('#628c7b');
    const cream = this.standard('#f0e5c9');
    this.mesh(this.box, cream, 0, 0.022, -11.3, 1, 0.024, 1);
    const rows = [[0], [-1, 0, 1], [-2, -1, 0, 1, 2], [0], [0]];
    rows.forEach((columns, row) => {
      for (const column of columns) {
        this.mesh(this.box, ink, column * 0.125, 0.04, -11.65 + row * 0.125, 0.125, 0.018, 0.125);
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
    this.root.add(this.target);
  }
}
