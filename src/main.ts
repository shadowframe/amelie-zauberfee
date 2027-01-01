import { Game } from './core/Game';
import { CONFIG } from './core/Config';
import { CharacterModel } from './entities/CharacterModel';
import { ChestModel } from './entities/ChestModel';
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

async function loadModels(): Promise<{ character: CharacterModel; chest: ChestModel }> {
  const [character, chest] = await Promise.allSettled([
    CharacterModel.load(import.meta.env.BASE_URL + CONFIG.assets.character),
    ChestModel.load(import.meta.env.BASE_URL + CONFIG.assets.chest),
  ]);
  // Wait for both results so a late successful request never leaks its resources.
  if (character.status === 'rejected') {
    if (chest.status === 'fulfilled') chest.value.dispose();
    throw character.reason;
  }
  if (chest.status === 'rejected') {
    character.value.dispose();
    throw chest.reason;
  }
  return { character: character.value, chest: chest.value };
}

void loadModels().then(({ character, chest }) => {
  if (disposed) { character.dispose(); chest.dispose(); return; }
  assetsLoaded = true;
  loading.remove();
  try { game = new Game(container, character, chest); }
  catch (error) { character.dispose(); chest.dispose(); throw error; }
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
