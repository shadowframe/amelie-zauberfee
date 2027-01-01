import { expect, it } from 'vitest';
import { Scene, Vector3 } from 'three';
import { ChestModel } from '../../src/entities/ChestModel';
import { HedgeModel } from '../../src/entities/HedgeModel';
import { PlantModel } from '../../src/entities/PlantModel';
import { RoadModel } from '../../src/entities/RoadModel';
import { StoneModel } from '../../src/entities/StoneModel';
import { TreeModel } from '../../src/entities/TreeModel';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { InteractionSystem } from '../../src/systems/InteractionSystem';
import { LEVELS } from '../../src/world/levels';
import { TestWorld } from '../../src/world/TestWorld';
import { loadScene } from '../helpers/loadScene';

it('tauscht Grenzen, Hindernisse und Truhe beim Hin- und Rückwechsel aus', async () => {
  const [chestScene, treeScene, bushScene, flowerScene, hedgeScene, roadScene, stoneScene] = await Promise.all([
    loadScene('treasure-chest.glb'), loadScene('tree.glb'), loadScene('bush.glb'), loadScene('flower-patch.glb'),
    loadScene('hedge.glb'), loadScene('road.glb'), loadScene('stone.glb'),
  ]);
  const chest = new ChestModel(chestScene);
  const world = new TestWorld(new Scene(), chest, new TreeModel(treeScene),
    new PlantModel(bushScene, 'bush'), new PlantModel(flowerScene, 'flowerPatch'),
    new HedgeModel(hedgeScene), new RoadModel(roadScene), new StoneModel(stoneScene));
  const collision = new CollisionSystem(world.obstacles, world.bounds);
  const interaction = new InteractionSystem(world.interactables);
  const clearing = LEVELS.clearing;
  const garden = LEVELS['flower-garden'];
  const clearingChestApproach = new Vector3(2, 0, 1);
  const gardenChestApproach = new Vector3(0, 0, -1);
  try {
    expect(collision.isWalkable(clearing.spawn)).toBe(true);
    expect(collision.isWalkable(clearing.chest)).toBe(false);
    expect(collision.isWalkable(garden.chest)).toBe(true);
    expect(collision.isWalkable({ x: 15, z: 0 })).toBe(false);
    expect(collision.isWalkable({ x: 0, z: 12 })).toBe(true);
    expect(interaction.execute(clearingChestApproach)).toContain('öffnet');
    world.update(0.1);
    expect(chest.lid.rotation.x).toBeLessThan(0);

    world.loadLevel(garden);
    expect(collision.isWalkable(garden.spawn)).toBe(true);
    expect(collision.isWalkable(garden.chest)).toBe(false);
    expect(collision.isWalkable(clearing.chest)).toBe(true);
    expect(collision.isWalkable({ x: 15, z: 0 })).toBe(true);
    expect(collision.isWalkable({ x: 0, z: 12 })).toBe(false);
    expect(chest.root.position).toMatchObject(garden.chest);
    expect(chest.isOpen).toBe(false);
    expect(chest.lid.rotation.x).toBe(0);
    expect(interaction.update(clearingChestApproach)).toBeNull();
    expect(interaction.execute(gardenChestApproach)).toContain('öffnet');

    world.loadLevel(clearing);
    expect(chest.root.position).toMatchObject(clearing.chest);
    expect(chest.isOpen).toBe(false);
    expect(collision.isWalkable(garden.chest)).toBe(true);
    expect(collision.isWalkable(clearing.chest)).toBe(false);
    expect(collision.isWalkable({ x: 15, z: 0 })).toBe(false);
    expect(interaction.update(gardenChestApproach)).toBeNull();
  } finally { world.dispose(); }
});
