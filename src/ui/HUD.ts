import type { GameSettings } from '../types';

interface HUDCallbacks {
  menu: () => void;
  action: () => void;
  toggleStatus: () => void;
}

interface HUDData {
  x: number;
  z: number;
  speed: number;
  animation: string;
  interaction: string | null;
  description: string | null;
}

const animationNames: Record<string, string> = {
  Idle: 'In Ruhe',
  Walk: 'Unterwegs',
  Action: 'Am Entdecken',
};

export class HUD {
  private readonly root: HTMLDivElement;
  private readonly events = new AbortController();
  private readonly levelHeading: HTMLHeadingElement;
  private readonly actionButton: HTMLButtonElement;
  private readonly actionName: HTMLElement;
  private readonly interactionName: HTMLElement;
  private readonly description: HTMLElement;
  private readonly position: HTMLElement;
  private readonly speed: HTMLElement;
  private readonly animation: HTMLElement;
  private readonly statusButton: HTMLButtonElement;
  private readonly statusDetails: HTMLElement;
  private readonly toast: HTMLElement;
  private toastTimer: number | undefined;

  constructor(container: HTMLElement, callbacks: HUDCallbacks) {
    container.classList.add('game-overlay');
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.root.dataset.testid = 'hud';
    this.root.innerHTML = `
      <header class="hud-header">
        <div class="garden-brand">
          <span class="eyebrow brand-eyebrow"><span class="brand-spark" aria-hidden="true"></span> AMÉLIE</span>
          <h1></h1>
        </div>
        <button class="menu-toggle pixel-panel" type="button" aria-label="Spielmenü öffnen" title="Spielmenü öffnen · Esc" data-testid="menu-button">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>
          <span>Menü</span><kbd>Esc</kbd>
        </button>
      </header>
      <section class="status-card pixel-panel" aria-label="Amélies Status">
        <button class="status-toggle" type="button" aria-expanded="true">
          <span class="status-dot" aria-hidden="true"></span>
          <span>Amélie <span class="status-state">In Ruhe</span></span>
          <svg class="status-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
        </button>
        <dl class="status-details">
          <div><dt>Position</dt><dd class="status-position">0,0 / 0,0</dd></div>
          <div><dt>Tempo</dt><dd class="status-speed">0,0 m/s</dd></div>
        </dl>
      </section>
      <div class="hud-toast" role="status" aria-live="polite" aria-atomic="true"></div>
      <footer class="hud-footer">
        <div class="onboarding-hint">
          <span class="hint-mark" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3h8v8H8zM12 11v9m-4-4h8m-8 0v4h8v-4"/></svg></span>
          <div><strong>Tippen: gehen</strong><span>Halten & ziehen: folgen</span></div>
        </div>
        <section class="interaction-card pixel-panel" aria-label="Entdeckung in der Nähe">
          <div class="interaction-copy"><h2 class="interaction-name">Auf Entdeckung</h2><p class="interaction-description">Geh zur Lichttruhe.</p></div>
          <button class="action-button" type="button" disabled data-testid="action-button"><span class="action-name">Erkunden</span><span class="action-arrow" aria-hidden="true">↗</span><kbd>E</kbd></button>
        </section>
      </footer>`;
    container.append(this.root);
    this.levelHeading = this.root.querySelector<HTMLHeadingElement>('h1')!;
    this.actionButton = this.root.querySelector<HTMLButtonElement>('.action-button')!;
    this.actionName = this.root.querySelector<HTMLElement>('.action-name')!;
    this.interactionName = this.root.querySelector<HTMLElement>('.interaction-name')!;
    this.description = this.root.querySelector<HTMLElement>('.interaction-description')!;
    this.position = this.root.querySelector<HTMLElement>('.status-position')!;
    this.speed = this.root.querySelector<HTMLElement>('.status-speed')!;
    this.animation = this.root.querySelector<HTMLElement>('.status-state')!;
    this.statusButton = this.root.querySelector<HTMLButtonElement>('.status-toggle')!;
    this.statusDetails = this.root.querySelector<HTMLElement>('.status-details')!;
    this.toast = this.root.querySelector<HTMLElement>('.hud-toast')!;
    this.statusDetails.id = `garden-status-${HUD.nextId++}`;
    this.statusButton.setAttribute('aria-controls', this.statusDetails.id);
    this.statusButton.setAttribute('aria-label', 'Statusdetails ausblenden');
    this.root.querySelector('.menu-toggle')!.addEventListener('click', callbacks.menu, { signal: this.events.signal });
    this.actionButton.addEventListener('click', callbacks.action, { signal: this.events.signal });
    this.statusButton.addEventListener('click', callbacks.toggleStatus, { signal: this.events.signal });
    for (const event of ['pointerdown', 'pointerup', 'pointermove', 'click', 'dblclick', 'contextmenu', 'wheel']) {
      this.root.addEventListener(event, e => e.stopPropagation(), { signal: this.events.signal });
    }
  }

  private static nextId = 0;

  setLevelName(name: string): void {
    if (this.levelHeading.textContent === name) return;
    this.levelHeading.textContent = name;
    if (this.toastTimer !== undefined) {
      window.clearTimeout(this.toastTimer);
      this.hideToast();
    }
  }

  update(data: HUDData): void {
    this.setText(this.position, `${data.x.toFixed(1).replace('.', ',')} / ${data.z.toFixed(1).replace('.', ',')}`);
    this.setText(this.speed, `${data.speed.toFixed(1).replace('.', ',')} m/s`);
    this.setText(this.animation, animationNames[data.animation] ?? data.animation);
    const nearby = data.interaction !== null;
    if (this.actionButton.disabled === nearby) this.actionButton.disabled = !nearby;
    const label = nearby ? `${data.interaction} erkunden` : 'Erkunden';
    if (this.actionButton.getAttribute('aria-label') !== label) this.actionButton.setAttribute('aria-label', label);
    this.setText(this.actionName, 'Erkunden');
    this.setText(this.interactionName, data.interaction ?? 'Auf Entdeckung');
    this.setText(this.description, data.description ?? 'Keine Entdeckung in der Nähe.');
    this.root.classList.toggle('has-interaction', nearby);
  }

  private setText(element: HTMLElement, text: string): void {
    if (element.textContent !== text) element.textContent = text;
  }

  private hideToast(): void {
    this.toast.classList.remove('is-visible');
    this.toast.textContent = '';
    this.toastTimer = undefined;
  }

  notify(message: string): void {
    window.clearTimeout(this.toastTimer);
    this.toast.textContent = message;
    this.toast.classList.add('is-visible');
    this.toastTimer = window.setTimeout(() => this.hideToast(), 5000);
  }

  applySettings(settings: GameSettings): void {
    this.root.style.setProperty('--gui-scale', String(settings.guiScale));
    this.statusDetails.hidden = settings.statusCollapsed;
    this.statusButton.setAttribute('aria-expanded', String(!settings.statusCollapsed));
    this.statusButton.setAttribute('aria-label', settings.statusCollapsed ? 'Statusdetails anzeigen' : 'Statusdetails ausblenden');
  }

  dispose(): void {
    this.events.abort();
    window.clearTimeout(this.toastTimer);
    this.root.remove();
  }
}
