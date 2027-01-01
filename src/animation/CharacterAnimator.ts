import { AnimationAction, AnimationMixer, LoopOnce, LoopRepeat, MathUtils } from 'three';
import { CONFIG } from '../core/Config';
import type { CharacterModel } from '../entities/CharacterModel';
import type { AnimationState } from '../types';

export class CharacterAnimator {
  private currentState: AnimationState = 'Idle';
  private walkBlend = 0;
  private actionTime = -1;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<AnimationState, AnimationAction>();
  private activeAction: AnimationAction | null = null;

  constructor(model: CharacterModel) {
    this.mixer = new AnimationMixer(model.root);
    for (const state of ['Idle', 'Walk', 'Action'] as const) {
      const clip = model.clips.find(candidate => candidate.name === state)!;
      this.actions.set(state, this.mixer.clipAction(clip));
    }
    this.transition('Idle');
  }

  get state(): AnimationState {
    return this.currentState;
  }

  triggerAction(): boolean {
    if (this.actionTime >= 0) return false;
    this.actionTime = 0;
    this.transition('Action');
    this.currentState = 'Action';
    return true;
  }

  update(dt: number, speed: number): void {
    const delta = Math.max(0, dt);
    const actualSpeed = Math.max(0, speed);
    this.walkBlend = MathUtils.damp(this.walkBlend, Math.min(1, actualSpeed / CONFIG.movement.speed), CONFIG.animation.blendRate, delta);
    if (this.actionTime >= 0) {
      this.actionTime += delta;
      if (this.actionTime >= this.actions.get('Action')!.getClip().duration) this.actionTime = -1;
    }
    const nextState: AnimationState = this.actionTime >= 0 ? 'Action' : this.walkBlend > 0.04 ? 'Walk' : 'Idle';
    if (nextState !== this.currentState) this.transition(nextState);
    this.mixer.update(delta);
    this.currentState = nextState;
  }

  reset(): void {
    this.walkBlend = 0;
    this.actionTime = -1;
    this.currentState = 'Idle';
    this.mixer.stopAllAction();
    this.activeAction = null;
    this.transition('Idle');
    this.mixer.update(0);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.activeAction = null;
  }

  private transition(state: AnimationState): void {
    const next = this.actions.get(state)!;
    if (next === this.activeAction) return;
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
