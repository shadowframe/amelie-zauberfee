import { AnimationClip, Bone, BufferGeometry, Group, MeshBasicMaterial, NumberKeyframeTrack, Skeleton, SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CharacterAnimator } from '../../src/animation/CharacterAnimator';
import { CharacterModel } from '../../src/entities/CharacterModel';

function skeletalModel(names = ['Idle', 'Walk', 'Action']): CharacterModel {
  const root = new Group();
  const body = new Group();
  body.name = 'Body';
  root.add(body);
  for (const name of ['LeftArm', 'RightArm', 'LeftLeg', 'RightLeg']) {
    const pivot = new Group();
    pivot.name = name;
    body.add(pivot);
  }
  const hip = new Bone();
  hip.name = 'Hip';
  const skin = new SkinnedMesh(new BufferGeometry(), new MeshBasicMaterial());
  skin.add(hip);
  skin.bind(new Skeleton([hip]));
  root.add(skin);
  const clips = names.map(name => new AnimationClip(name, 1, [
    new NumberKeyframeTrack('Hip.rotation[x]', [0, 1], [0, 0.8]),
  ]));
  return new CharacterModel(root, clips);
}

describe('Skelettbasierte Charakteranimation', () => {
  it('verlangt alle Blender-Clips und wechselt mit Mixer zwischen Idle, Walk und Action', () => {
    expect(() => skeletalModel([])).toThrow('Skelett-Clip „Idle“ fehlt');
    expect(() => skeletalModel(['Idle', 'Walk'])).toThrow('Skelett-Clip „Action“ fehlt');

    const model = skeletalModel();
    const animator = new CharacterAnimator(model);
    animator.update(0.5, 0);
    const hip = model.root.getObjectByName('Hip');
    expect(hip?.rotation.x).toBeGreaterThan(0);
    for (let frame = 0; frame < 20; frame += 1) animator.update(1 / 60, 4);
    expect(animator.state).toBe('Walk');
    expect(animator.triggerAction()).toBe(true);
    expect(animator.triggerAction()).toBe(false);
    animator.update(0.2, 4);
    expect(animator.state).toBe('Action');
    animator.update(1, 4);
    expect(animator.state).toBe('Walk');
    animator.reset();
    expect(animator.state).toBe('Idle');
    model.dispose();
  });
});
