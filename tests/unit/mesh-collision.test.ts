import { BoxGeometry, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { ColliderTriangle, Obstacle } from '../../src/types';
import { CollisionSystem } from '../../src/systems/CollisionSystem';
import { JumpSystem } from '../../src/systems/JumpSystem';

function boxTriangles(x: number, y: number, z: number, width: number, height: number, depth: number): ColliderTriangle[] {
  const box = new BoxGeometry(width, height, depth).translate(x, y, z);
  const positions = box.getAttribute('position'), index = box.getIndex()!;
  const point = (i: number) => ({
    x: positions.getX(index.getX(i)), y: positions.getY(index.getX(i)), z: positions.getZ(index.getX(i)),
  });
  const result: ColliderTriangle[] = [];
  for (let i = 0; i < index.count; i += 3) result.push({ a: point(i), b: point(i + 1), c: point(i + 2) });
  box.dispose();
  return result;
}

it('lässt die Aussparung frei und ermöglicht die Landung auf einer niedrigen Stufe', () => {
  const obstacle: Obstacle = {
    id: 'house', minX: -2, maxX: 2, minZ: -2, maxZ: 2,
    mesh: { x: 0, z: 0, triangles: [
      ...boxTriangles(-1, 1, 0, 2, 2, 4),
      ...boxTriangles(1, 1, -1, 2, 2, 2),
      ...boxTriangles(1, 0.17, 1, 2, 0.34, 1),
    ] },
  };
  const collision = new CollisionSystem([obstacle]);
  expect(collision.isWalkable({ x: 1, z: 1.95 })).toBe(true);
  expect(collision.isWalkable({ x: -1, z: 1 })).toBe(false);
  expect(collision.isWalkable({ x: 1, z: 1 })).toBe(false);
  expect(collision.surfaceAt(new Vector3(1, 0, 1), 0.2)).toBeCloseTo(0.34);
  const jumper = new JumpSystem(), position = new Vector3(1, 0, 3);
  jumper.jump();
  for (let i = 0; i < 80; i++) {
    if (position.z > 1) collision.move(position, 0, -0.07, jumper.height);
    jumper.update(1 / 60, collision.surfaceAt(position, jumper.height));
  }
  expect(position.z).toBeLessThan(1.1);
  expect(jumper.height).toBeCloseTo(0.34);
});

it('hüpft beim Laufen automatisch auf niedrige Stufen und stoppt vor hohen Wänden', async () => {
  const { MovementSystem } = await import('../../src/systems/MovementSystem');
  const obstacle: Obstacle = {
    id: 'house', minX: -2, maxX: 2, minZ: -3, maxZ: 1,
    mesh: { x: 0, z: 0, triangles: [
      ...boxTriangles(0, 0.17, 0, 4, 0.34, 2),
      ...boxTriangles(0, 2, -2, 4, 4, 2),
    ] },
  };
  const collision = new CollisionSystem([obstacle]);
  const movement = new MovementSystem(collision), jump = new JumpSystem();
  const state = { position: new Vector3(0, 0, 2), velocity: new Vector3(), heading: 0, animation: 'Idle' as const };
  let hopped = false, landed = false;
  for (let i = 0; i < 180; i++) {
    movement.update(state, { x: 0, z: -1, target: null, continuous: false }, 1 / 60, jump.height);
    if (movement.autoJumpTarget !== null && jump.jumpTo(movement.autoJumpTarget)) hopped = true;
    jump.update(1 / 60, collision.surfaceAt(state.position, jump.height));
    if (Math.abs(jump.height - 0.34) < 1e-4) landed = true;
  }
  expect(hopped).toBe(true);
  expect(landed).toBe(true);
  expect(state.position.z).toBeGreaterThan(-1);
  expect(state.position.z).toBeLessThan(0);
});
