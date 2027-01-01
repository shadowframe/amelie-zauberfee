import { CharacterModel } from '../../src/entities/CharacterModel';
import { loadScene } from './loadScene';

export async function loadCharacter(): Promise<CharacterModel> {
  return new CharacterModel(await loadScene('amelie-chibi.glb'));
}
