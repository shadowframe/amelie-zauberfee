import { describe, expect, it } from 'vitest';
import { Box3, Mesh } from 'three';
import { CharacterModel } from '../../src/entities/CharacterModel';
import { loadCharacter } from '../helpers/loadCharacter';

describe('Texturiertes Chibi-Asset', () => {
  it('bewahrt Form, Größe, Bodenkontakt und Pivots der bisherigen Figur', async () => {
    const model = await loadCharacter();
    expect(model.skeletal).toBe(true);
    expect(model.clips.map(clip => clip.name).sort()).toEqual(['Action', 'Idle', 'Walk']);
    const bounds = new Box3().setFromObject(model.root);
    for (const [actual, expected] of [
      [bounds.min.x, -0.5382], [bounds.min.y, 0], [bounds.min.z, -0.4278],
      [bounds.max.x, 0.5382], [bounds.max.y, 2.07], [bounds.max.z, 0.4002],
    ] as const) expect(actual).toBeCloseTo(expected, 5);
    expect(model.body.position.y).toBeCloseTo(1.05, 5);
    expect(model.leftArm.position.x).toBeCloseTo(-0.46, 5);
    expect(model.rightArm.position.x).toBeCloseTo(0.46, 5);
    model.root.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const uv = object.geometry.getAttribute('uv');
      expect(uv.count).toBe(object.geometry.getAttribute('position').count);
      for (let index = 0; index < uv.count; index++) {
        expect(uv.getX(index)).toBeGreaterThanOrEqual(0); expect(uv.getX(index)).toBeLessThanOrEqual(1);
        expect(uv.getY(index)).toBeGreaterThanOrEqual(0); expect(uv.getY(index)).toBeLessThanOrEqual(1);
      }
    });
    model.dispose();
  });

  it('weist ein Asset mit fehlendem Animationspivot verständlich zurück', async () => {
    const model = await loadCharacter();
    model.rightArm.removeFromParent();
    expect(() => new CharacterModel(model.root)).toThrow('RightArm');
  });
});
