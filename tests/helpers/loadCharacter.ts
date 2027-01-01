import type { AnimationClip } from 'three';
import { CharacterModel } from '../../src/entities/CharacterModel';
import { loadScene } from './loadScene';

export async function loadCharacter(): Promise<CharacterModel> {
  let clips: AnimationClip[] = [];
  const root = await loadScene('amelie-chibi.glb', animations => { clips = animations; });
  return new CharacterModel(root, clips);
}
