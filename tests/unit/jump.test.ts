import { expect, it } from 'vitest';
import { JumpSystem } from '../../src/systems/JumpSystem';

it('springt einmal, landet und kann danach erneut springen', () => {
  const jump = new JumpSystem();
  expect(jump.jump()).toBe(true);
  expect(jump.jump()).toBe(false);
  jump.update(0.2);
  expect(jump.height).toBeGreaterThan(0);
  expect(jump.jump()).toBe(false);
  for (let i = 0; i < 60; i++) jump.update(1 / 60);
  expect(jump.height).toBe(0);
  expect(jump.jump()).toBe(true);
  jump.reset();
  expect(jump.height).toBe(0);
  expect(jump.jump()).toBe(true);
});
