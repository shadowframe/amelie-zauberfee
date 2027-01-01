import { AnimationAction, AnimationMixer, LoopOnce, LoopRepeat, MathUtils } from 'three';
import { CONFIG } from '../core/Config';
import type { CharacterModel } from '../entities/CharacterModel';
import type { AnimationState } from '../types';

export class CharacterAnimator {
  private currentState: AnimationState = 'Idle';
  private time = 0;
  private phase = 0;
  private walkBlend = 0;
  private actionTime = -1;
  private readonly restingHeight: number;
  private readonly mixer: AnimationMixer | null;
  private readonly actions = new Map<AnimationState, AnimationAction>();
  private activeAction: AnimationAction | null = null;

  constructor(private readonly model: CharacterModel) {
    this.restingHeight = model.body.position.y;
    if (model.skeletal) {
      this.mixer = new AnimationMixer(model.root);
      for (const state of ['Idle', 'Walk', 'Action'] as const) {
        const clip = model.clips.find(candidate => candidate.name === state);
        if (clip) this.actions.set(state, this.mixer.clipAction(clip));
      }
      this.transition('Idle');
    } else {
      this.mixer = null;
    }
  }

  get state(): AnimationState {
    return this.currentState;
  }

  triggerAction(): boolean {
    if (this.actionTime >= 0) return false;
    this.actionTime = 0;
    if (this.mixer) this.transition('Action');
    this.currentState = 'Action';
    return true;
  }

  update(dt: number, speed: number): void {
    const delta = Math.max(0, dt);
    const actualSpeed = Math.max(0, speed);
    this.time += delta;
    this.phase = (this.phase + delta * actualSpeed * 2.8) % (Math.PI * 2);
    this.walkBlend = MathUtils.damp(this.walkBlend, Math.min(1, actualSpeed / CONFIG.movement.speed), CONFIG.animation.blendRate, delta);
    if (this.actionTime >= 0) {
      this.actionTime += delta;
      const actionDuration = this.actions.get('Action')?.getClip().duration ?? CONFIG.animation.actionDuration;
      if (this.actionTime >= actionDuration) this.actionTime = -1;
    }
    const nextState: AnimationState = this.actionTime >= 0 ? 'Action' : this.walkBlend > 0.04 ? 'Walk' : 'Idle';
    if (this.mixer) {
      if (nextState !== this.currentState) this.transition(nextState);
      this.mixer.update(delta);
      this.currentState = nextState;
      return;
    }

    const action = this.actionTime < 0 ? 0 : Math.sin((this.actionTime / CONFIG.animation.actionDuration) * Math.PI);
    const stride = Math.sin(this.phase) * this.walkBlend;
    const idle = Math.sin(this.time * 1.8);
    const model = this.model;
    model.body.position.y = this.restingHeight + Math.abs(Math.sin(this.phase)) * this.walkBlend * 0.045 + (idle + 1) * 0.0045 * (1 - this.walkBlend);
    model.body.rotation.z = stride * 0.035;
    model.body.rotation.x = -this.walkBlend * 0.045 - action * 0.06;
    model.leftLeg.rotation.x = stride * 0.62;
    model.rightLeg.rotation.x = -stride * 0.62;
    model.leftArm.rotation.x = -stride * 0.57 - action * 0.3;
    model.rightArm.rotation.x = stride * 0.57 * (1 - action) - action * 2.2;
    model.leftArm.rotation.z = 0.055 + idle * 0.018 + action * 0.12;
    model.rightArm.rotation.z = -0.055 - idle * 0.018 - action * 0.35;
    this.currentState = nextState;
  }

  reset(): void {
    this.time = 0;
    this.phase = 0;
    this.walkBlend = 0;
    this.actionTime = -1;
    this.currentState = 'Idle';
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.activeAction = null;
      this.transition('Idle');
      this.mixer.update(0);
      return;
    }
    this.model.body.position.y = this.restingHeight;
    this.model.body.rotation.set(0, 0, 0);
    this.model.leftArm.rotation.set(0, 0, 0.055);
    this.model.rightArm.rotation.set(0, 0, -0.055);
    this.model.leftLeg.rotation.set(0, 0, 0);
    this.model.rightLeg.rotation.set(0, 0, 0);
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    if (this.mixer) this.mixer.uncacheRoot(this.model.root);
    this.activeAction = null;
  }

  private transition(state: AnimationState): void {
    const next = this.actions.get(state);
    if (!next || next === this.activeAction) return;
    const previous = this.activeAction;
    next.reset();
    next.enabled = true;
    next.setLoop(state === 'Action' ? LoopOnce : LoopRepeat, state === 'Action' ? 1 : Infinity);
    next.clampWhenFinished = state === 'Action';
    next.play();
    if (previous) previous.crossFadeTo(next, 1 / CONFIG.animation.blendRate, true);
    this.activeAction = next;
  }
}
