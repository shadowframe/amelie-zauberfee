import { Game } from './core/Game';
import { CONFIG } from './core/Config';
import { CharacterModel } from './entities/CharacterModel';
import { ChestModel } from './entities/ChestModel';
import { TreeModel } from './entities/TreeModel';
import { PlantModel } from './entities/PlantModel';
import { HedgeModel } from './entities/HedgeModel';
import { RoadModel } from './entities/RoadModel';
import { StoneModel } from './entities/StoneModel';
import { HouseModel } from './entities/HouseModel';
import '@fontsource/pixelify-sans/latin-600.css';
import './styles/main.css';

declare global { interface Window { __game?: { snapshot: () => ReturnType<Game['snapshot']> } } }
const container = document.querySelector<HTMLElement>('#app');
if (!container) throw new Error('Das Spielelement #app fehlt.');
const loading = document.createElement('p');
loading.className = 'asset-loading';
loading.setAttribute('role', 'status');
loading.setAttribute('aria-live', 'polite');
loading.textContent = 'Chibi und Schatztruhe werden geladen …';
container.append(loading);
let disposed = false;
let assetsLoaded = false;
let game: Game | null = null;

import.meta.hot?.dispose(() => {
  disposed = true;
  loading.remove();
  game?.dispose();
  delete window.__game;
});

async function loadModels() {
  const results = await Promise.allSettled([
    CharacterModel.load(import.meta.env.BASE_URL + CONFIG.assets.character),
    ChestModel.load(import.meta.env.BASE_URL + CONFIG.assets.chest),
    TreeModel.load(import.meta.env.BASE_URL + CONFIG.assets.tree),
    PlantModel.load(import.meta.env.BASE_URL + 'assets/models/bush.glb', 'bush'),
    PlantModel.load(import.meta.env.BASE_URL + 'assets/models/flower-patch.glb', 'flowerPatch'),
    HedgeModel.load(import.meta.env.BASE_URL + 'assets/models/hedge.glb'),
    RoadModel.load(import.meta.env.BASE_URL + CONFIG.assets.road),
    StoneModel.load(import.meta.env.BASE_URL + CONFIG.assets.stone),
    HouseModel.load(import.meta.env.BASE_URL + CONFIG.assets.house),
    HouseModel.load(import.meta.env.BASE_URL + CONFIG.assets.houseTeal),
  ]);
  const [character, chest, tree, bush, flowerPatch, hedge, road, stone, house, houseTeal] = results;
  // Wait for all results so a late successful request never leaks its resources.
  if (character.status === 'rejected' || chest.status === 'rejected' || tree.status === 'rejected'
      || bush.status === 'rejected' || flowerPatch.status === 'rejected' || hedge.status === 'rejected'
      || road.status === 'rejected' || stone.status === 'rejected' || house.status === 'rejected' || houseTeal.status === 'rejected') {
    for (const result of results) if (result.status === 'fulfilled') result.value.dispose();
    throw results.find(result => result.status === 'rejected')!.reason;
  }
  return [character.value, chest.value, tree.value, bush.value, flowerPatch.value, hedge.value, road.value, stone.value, house.value, houseTeal.value] as const;
}

void loadModels().then(models => {
  if (disposed) { for (const model of models) model.dispose(); return; }
  assetsLoaded = true;
  loading.remove();
  try { game = new Game(container, ...models); }
  catch (error) { for (const model of models) model.dispose(); throw error; }
  const activeGame = game;
  if (import.meta.env.DEV) window.__game = { snapshot: () => activeGame.snapshot() };
}).catch((error: unknown) => {
  if (disposed) return;
  console.error('Die Spielwelt konnte nicht gestartet werden.', error);
  loading.className = 'startup-error';
  loading.setAttribute('role', 'alert');
  loading.textContent = assetsLoaded
    ? 'Die 3D-Spielwelt konnte nicht gestartet werden. Bitte aktiviere WebGL und lade die Seite erneut.'
    : 'Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.';
  container.replaceChildren(loading);
});
