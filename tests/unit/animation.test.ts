import { AnimationMixer, Box3, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CharacterAnimator } from '../../src/animation/CharacterAnimator';
import type { CharacterModel } from '../../src/entities/CharacterModel';
import { loadCharacter } from '../helpers/loadCharacter';

function skin(model: CharacterModel, name: string): SkinnedMesh {
  const mesh = model.root.getObjectByName(name);
  if (!(mesh instanceof SkinnedMesh)) throw new Error(`Chibi-Skin fehlt: ${name}`);
  return mesh;
}

function center(mesh: SkinnedMesh): Vector3 {
  return new Box3().setFromObject(mesh, true).getCenter(new Vector3());
}

function displacementAt(model: CharacterModel, name: string, phase: number, meshes: SkinnedMesh[]): Vector3[] {
  const clip = model.clips.find(clip => clip.name === name)!;
  const mixer = new AnimationMixer(model.root);
  mixer.clipAction(clip).play();
  mixer.update(0);
  model.root.updateMatrixWorld(true);
  const before = meshes.map(center);
  mixer.setTime(clip.duration * phase);
  model.root.updateMatrixWorld(true);
  const deltas = meshes.map((mesh, i) => center(mesh).sub(before[i]!));
  mixer.stopAllAction();
  return deltas;
}

describe('Charakteranimation', () => {
  it('dreht Rumpf, Arme und Beine um die ursprünglichen Pivot-Ursprünge', async () => {
    const model = await loadCharacter();
    const { bones } = skin(model, 'Hand_Right').skeleton;
    for (const pivot of [model.body, model.leftArm, model.rightArm, model.leftLeg, model.rightLeg]) {
      const bone = bones.find(bone => bone.userData.name === pivot.userData.name)!;
      expect(bone.getWorldPosition(new Vector3()).distanceTo(pivot.getWorldPosition(new Vector3()))).toBeCloseTo(0, 5);
    }
    model.dispose();
  });

  it('hebt im Idle den Körper leicht an und kippt die Arme seitlich statt nach vorne', async () => {
    const model = await loadCharacter();
    const [head, leftHand, rightHand] = displacementAt(model, 'Idle', 0.5,
      [skin(model, 'Head'), skin(model, 'Hand_Left'), skin(model, 'Hand_Right')]);
    expect(head!.y).toBeGreaterThan(0.005);
    expect(leftHand!.x).toBeGreaterThan(0.008);
    expect(rightHand!.x).toBeLessThan(-0.008);
    expect(leftHand!.z).toBeCloseTo(0, 4);
    expect(rightHand!.z).toBeCloseTo(0, 4);
    model.dispose();
  });

  it('schwingt Arme und Beine in Gehrichtung gegenläufig statt seitlich', async () => {
    const model = await loadCharacter();
    const parts = ['Hand_Left', 'Hand_Right', 'Shoe_Left', 'Shoe_Right'].map(name => skin(model, name));
    for (const [phase, direction] of [[0.25, 1], [0.75, -1]] as const) {
      const [leftHand, rightHand, leftFoot, rightFoot] = displacementAt(model, 'Walk', phase, parts);
      expect(direction * leftHand!.z).toBeGreaterThan(0.15);
      expect(direction * rightHand!.z).toBeLessThan(-0.15);
      expect(direction * leftFoot!.z).toBeLessThan(-0.15);
      expect(direction * rightFoot!.z).toBeGreaterThan(0.15);
      for (const delta of [leftHand!, rightHand!, leftFoot!, rightFoot!]) {
        expect(Math.abs(delta.x)).toBeLessThan(0.06);
      }
    }
    model.dispose();
  });

  it('hebt bei Action die rechte Hand nach vorne und über die Schulter', async () => {
    const model = await loadCharacter();
    const hand = skin(model, 'Hand_Right');
    const [forward] = displacementAt(model, 'Action', 0.25, [hand]);
    const [raised] = displacementAt(model, 'Action', 0.5, [hand]);
    expect(forward!.z).toBeGreaterThan(0.3);
    expect(raised!.y).toBeGreaterThan(0.45);
    expect(Math.abs(raised!.x)).toBeLessThan(0.16);
    model.dispose();
  });

  it('wechselt anhand der tatsächlichen Geschwindigkeit zwischen Idle und Walk und kehrt nach Action zurück', async () => {
    const model = await loadCharacter();
    const animator = new CharacterAnimator(model);
    animator.update(1 / 60, 0);
    expect(animator.state).toBe('Idle');
    for (let frame = 0; frame < 30; frame++) animator.update(1 / 60, 4);
    expect(animator.state).toBe('Walk');

    expect(animator.triggerAction()).toBe(true);
    expect(animator.triggerAction()).toBe(false);
    for (let frame = 0; frame < 10; frame++) animator.update(1 / 60, 4);
    expect(animator.state).toBe('Action');
    for (let frame = 0; frame < 60; frame++) animator.update(1 / 60, 4);
    expect(animator.state).toBe('Walk');
    for (let frame = 0; frame < 60; frame++) animator.update(1 / 60, 0);
    expect(animator.state).toBe('Idle');
    animator.reset();
    animator.dispose();
    model.dispose();
  });
});
