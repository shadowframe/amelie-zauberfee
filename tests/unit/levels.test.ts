import { expect, it } from 'vitest';
import { Box3, Scene, Vector3 } from 'three';
import { ChestModel } from '../../src/entities/ChestModel';
import { HedgeModel } from '../../src/entities/HedgeModel';
import { PlantModel } from '../../src/entities/PlantModel';
import { RoadModel } from '../../src/entities/RoadModel';
import { StoneModel } from '../../src/entities/StoneModel';
import { TreeModel } from '../../src/entities/TreeModel';
import { HouseModel } from '../../src/entities/HouseModel';
import { JumpSystem } from '../../src/systems/JumpSystem';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { InteractionSystem } from '../../src/systems/InteractionSystem';
import { LEVELS } from '../../src/world/levels';
import { TestWorld } from '../../src/world/TestWorld';
import { loadScene } from '../helpers/loadScene';

it('wechselt zwischen dem nackten Hauslevel und der Lichtung', async () => {
  const [chestScene, treeScene, bushScene, flowerScene, hedgeScene, roadScene, stoneScene, houseScene, tealScene] = await Promise.all([
    loadScene('treasure-chest.glb'), loadScene('tree.glb'), loadScene('bush.glb'), loadScene('flower-patch.glb'),
    loadScene('hedge.glb'), loadScene('road.glb'), loadScene('stone.glb'), loadScene('house.glb'), loadScene('house-teal.glb'),
  ]);
  const chest = new ChestModel(chestScene);
  const house = new HouseModel(houseScene);
  const houseTeal = new HouseModel(tealScene);
  const world = new TestWorld(new Scene(), chest, new TreeModel(treeScene),
    new PlantModel(bushScene, 'bush'), new PlantModel(flowerScene, 'flowerPatch'),
    new HedgeModel(hedgeScene), new RoadModel(roadScene), new StoneModel(stoneScene), LEVELS.clearing, house, houseTeal);
  const collision = new CollisionSystem(world.obstacles, world.bounds);
  const interaction = new InteractionSystem(world.interactables);
  const clearing = LEVELS.clearing;
  const garden = LEVELS['flower-garden'];
  const clearingChestApproach = new Vector3(2, 0, 1);
  const gardenChestApproach = new Vector3(0, 0, -1);
  try {
    expect(collision.isWalkable(clearing.spawn)).toBe(true);
    expect(collision.isWalkable(clearing.chest)).toBe(false);
    expect(garden.house).toMatchObject({ x: 0, z: 0 });
    expect(collision.isWalkable({ x: 15, z: 0 })).toBe(false);
    expect(collision.isWalkable({ x: 0, z: 12 })).toBe(true);
    expect(interaction.execute(clearingChestApproach)).toContain('öffnet');
    world.update(0.1);
    expect(chest.lid.rotation.x).toBeLessThan(0);

    world.loadLevel(garden);
    expect(collision.isWalkable(garden.spawn)).toBe(true);
    expect(collision.isWalkable({ x: 0, z: 0.3 })).toBe(false);
    expect(collision.isWalkable({ x: 0, z: 7.2 })).toBe(true);
    const footprint = house.footprint;
    expect(footprint.maxX).toBeGreaterThan(3);
    expect(footprint.maxZ).toBeGreaterThan(3);
    const collider = house.root.getObjectByName('Collider')!;
    collider.updateWorldMatrix(true, true);
    const colliderBounds = new Box3().setFromObject(collider, true);
    expect(footprint.maxZ).toBeCloseTo(colliderBounds.max.z);
    expect(house.root.getObjectByName('Collider')?.visible).toBe(false);
    expect(collision.isWalkable({ x: 0, z: footprint.maxZ - 0.1 })).toBe(false);
    expect(collision.isWalkable({ x: 0, z: footprint.minZ + 0.1 })).toBe(false);
    expect(footprint.maxX).toBeLessThan(9.2 + houseTeal.footprint.minX);
    expect(collision.isWalkable({ x: 15, z: 0 })).toBe(true);
    expect(collision.isWalkable({ x: 0, z: 12 })).toBe(false);
    expect(world.obstacles.map(obstacle => obstacle.id)).toEqual(['house', 'house-teal']);
    expect(collision.isWalkable({ x: 9.2, z: 0.3 })).toBe(false);
    expect(houseTeal.root.position).toMatchObject({ x: 9.2, z: 0 });
    expect(world.interactables).toHaveLength(0);
    expect(house.root.parent?.name).toBe(garden.name);
    expect(house.root.position).toMatchObject({ x: 0, z: 0 });
    // The exported low entrance slab is reachable by jumping and supports landing.
    const jumper = new JumpSystem();
    const feet = new Vector3(1, 0, 6.2);
    expect(jumper.jump()).toBe(true);
    for (let i = 0; i < 80; i++) {
      if (feet.z > 4.4) collision.move(feet, 0, -0.035, jumper.height);
      jumper.update(1 / 60, collision.surfaceAt(feet, jumper.height));
    }
    expect(feet.z).toBeLessThan(4.5);
    expect(jumper.height).toBeCloseTo(0.34, 2);
    expect(jumper.jump()).toBe(true);
    expect(chest.isOpen).toBe(false);
    expect(chest.lid.rotation.x).toBe(0);
    expect(interaction.update(clearingChestApproach)).toBeNull();
    expect(interaction.execute(gardenChestApproach)).toBeNull();

    world.loadLevel(clearing);
    expect(chest.root.position).toMatchObject(clearing.chest);
    expect(house.root.parent).toBeNull();
    expect(houseTeal.root.parent).toBeNull();
    expect(chest.isOpen).toBe(false);
    expect(collision.isWalkable(clearing.chest)).toBe(false);
    expect(collision.isWalkable({ x: 15, z: 0 })).toBe(false);
    expect(interaction.update(gardenChestApproach)).toBeNull();
  } finally { world.dispose(); }
});
