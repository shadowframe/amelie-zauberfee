import type { GameSettings } from '../types';
import type { LevelId } from '../world/levels';
import { Settings } from './Settings';

interface LevelOption {
  id: LevelId;
  name: string;
}

interface MenuCallbacks {
  resume: () => void;
  reset: () => void;
  settings: (settings: GameSettings) => void;
  selectLevel: (level: LevelId) => void;
}

export class Menu {
  private static nextId = 0;
  private readonly dialog: HTMLDialogElement;
  private readonly events = new AbortController();
  private readonly settingsPanel: Settings;
  private readonly resumeButton: HTMLButtonElement;
  private readonly eyebrow: HTMLElement;
  private readonly levelButtons = new Map<LevelId, { name: string; button: HTMLButtonElement }>();
  private previousFocus: HTMLElement | null = null;

  constructor(container: HTMLElement, settings: GameSettings, levels: readonly LevelOption[], callbacks: MenuCallbacks) {
    container.classList.add('game-overlay');
    const id = `garden-menu-${Menu.nextId++}`;
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'garden-dialog';
    this.dialog.dataset.testid = 'game-menu';
    this.dialog.setAttribute('aria-labelledby', `${id}-title`);
    this.dialog.setAttribute('aria-describedby', `${id}-description`);
    this.dialog.innerHTML = `
      <div class="menu-shell">
        <header class="menu-header"><span class="eyebrow">AMÉLIE</span><button class="menu-close" type="button" aria-label="Zurück zum Spiel"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="square" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
        <div class="menu-intro"><span class="menu-badge">SPIEL PAUSIERT</span><h2 id="${id}-title">Dein Abenteuer.</h2><p id="${id}-description">Eine kleine Pause. Dann geht’s weiter.</p></div>
        <nav class="menu-actions" aria-label="Spielmenü">
          <button type="button" class="resume-button"><span>Spiel fortsetzen</span><span aria-hidden="true">↗</span></button>
          <button type="button" class="menu-section-toggle" aria-expanded="false" aria-controls="${id}-levels"><span><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></svg>Level auswählen</span><span class="section-plus" aria-hidden="true"></span></button>
          <section class="menu-section levels-section" id="${id}-levels" aria-label="Level auswählen" hidden></section>
          <button type="button" class="menu-section-toggle" aria-expanded="false" aria-controls="${id}-settings"><span><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><path d="M4 7h16M4 17h16M9 4v6m6 4v6"/></svg>Einstellungen</span><span class="section-plus" aria-hidden="true"></span></button>
          <section class="menu-section settings-section" id="${id}-settings" aria-label="Einstellungen" hidden></section>
          <button type="button" class="menu-section-toggle" aria-expanded="false" aria-controls="${id}-controls"><span><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><rect x="3" y="5" width="18" height="14"/><path d="M7 10h1m3 0h1m3 0h1M7 14h10"/></svg>Steuerung anzeigen</span><span class="section-plus" aria-hidden="true"></span></button>
          <section class="menu-section controls-section" id="${id}-controls" aria-label="Steuerung" hidden>
            <h3>So steuerst du Amélie</h3>
            <dl class="controls-list"><div><dt>Tippen oder klicken</dt><dd>Setzt dein nächstes Ziel auf dem Boden.</dd></div><div><dt>Halten & ziehen</dt><dd>Amélie folgt deiner Berührung oder dem Mauszeiger, bis du loslässt.</dd></div><div><dt><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></dt><dd>Mit der Tastatur gehen.</dd></div><div><dt><kbd>Space</kbd></dt><dd>Springen.</dd></div><div><dt><kbd>E</kbd></dt><dd>Eine Entdeckung in deiner Nähe erkunden.</dd></div><div><dt><kbd>Esc</kbd></dt><dd>Menü öffnen oder zum Spiel zurückkehren.</dd></div></dl>
            <p class="controls-note">Amélie geht direkt zum Ziel, ohne automatische Wegfindung. Tippe bei einem Hindernis einfach einen Punkt daneben an.</p>
          </section>
        </nav>
        <footer class="menu-footer"><button type="button" class="reset-button"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 1 1 0 7M4 4v5h5"/></svg>Spiel zurücksetzen</button><p>Setzt die Spielstände aller Level und die Einstellungen zurück. Du startest wieder auf der Lichtung.</p></footer>
      </div>`;
    container.append(this.dialog);
    this.resumeButton = this.dialog.querySelector<HTMLButtonElement>('.resume-button')!;
    this.eyebrow = this.dialog.querySelector<HTMLElement>('.menu-header .eyebrow')!;
    const levelsContainer = this.dialog.querySelector<HTMLElement>('.levels-section')!;
    for (const { id, name } of levels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-option';
      const label = document.createElement('span');
      label.className = 'level-name';
      label.textContent = name;
      const badge = document.createElement('span');
      badge.className = 'level-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = 'Aktiv';
      button.append(label, badge);
      button.addEventListener('click', () => callbacks.selectLevel(id), { signal: this.events.signal });
      levelsContainer.append(button);
      this.levelButtons.set(id, { name, button });
    }
    const settingsContainer = this.dialog.querySelector<HTMLElement>('.settings-section')!;
    this.settingsPanel = new Settings(settingsContainer, settings, callbacks.settings);
    this.applySettings(settings);
    this.resumeButton.addEventListener('click', callbacks.resume, { signal: this.events.signal });
    this.dialog.querySelector('.menu-close')!.addEventListener('click', callbacks.resume, { signal: this.events.signal });
    this.dialog.querySelector('.reset-button')!.addEventListener('click', callbacks.reset, { signal: this.events.signal });
    for (const button of this.dialog.querySelectorAll<HTMLButtonElement>('.menu-section-toggle')) {
      const panel = this.dialog.querySelector<HTMLElement>(`#${button.getAttribute('aria-controls')}`)!;
      button.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        button.setAttribute('aria-expanded', String(!panel.hidden));
      }, { signal: this.events.signal });
    }
    this.dialog.addEventListener('cancel', event => {
      event.preventDefault();
      event.stopPropagation();
      callbacks.resume();
    }, { signal: this.events.signal });
    for (const event of ['pointerdown', 'pointerup', 'pointermove', 'click', 'dblclick', 'contextmenu', 'wheel', 'keydown', 'keyup']) {
      this.dialog.addEventListener(event, e => e.stopPropagation(), { signal: this.events.signal });
    }
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  open(): void {
    if (this.dialog.open) return;
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.dialog.showModal();
    this.dialog.scrollTop = 0;
    this.resumeButton.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.dialog.open) return;
    this.dialog.close();
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }

  setLevel(id: LevelId): void {
    for (const [option, { name, button }] of this.levelButtons) {
      if (option === id) {
        button.setAttribute('aria-current', 'true');
        this.eyebrow.textContent = `AMÉLIE · ${name.toLocaleUpperCase('de-DE')}`;
      } else {
        button.removeAttribute('aria-current');
      }
    }
  }

  applySettings(settings: GameSettings): void {
    this.dialog.style.setProperty('--gui-scale', String(settings.guiScale));
    this.settingsPanel.update(settings);
  }

  dispose(): void {
    this.close();
    this.events.abort();
    this.settingsPanel.dispose();
    this.dialog.remove();
  }
}
