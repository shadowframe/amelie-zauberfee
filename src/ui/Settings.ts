import type { GameSettings } from '../types';

const decimal = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
let nextSettingsId = 0;

type RangeKey = 'volume' | 'cameraDistance' | 'touchSensitivity' | 'guiScale';

interface RangeControl {
  input: HTMLInputElement;
  output: HTMLOutputElement;
  format: (value: number) => string;
}

/** Edits a private snapshot; the game owns persistence and application. */
export class Settings {
  private readonly root: HTMLElement;
  private readonly events = new AbortController();
  private readonly quality: HTMLSelectElement;
  private readonly ranges = new Map<RangeKey, RangeControl>();
  private settings: GameSettings;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    private readonly onChange: (settings: GameSettings) => void,
  ) {
    this.settings = { ...settings };
    this.root = document.createElement('div');
    this.root.className = 'settings-fields';
    container.append(this.root);
    const prefix = `garden-settings-${++nextSettingsId}`;
    const qualityField = document.createElement('div');
    qualityField.className = 'setting-field';
    const qualityLabel = document.createElement('label');
    qualityLabel.htmlFor = `${prefix}-quality`;
    qualityLabel.textContent = 'Grafikqualität';
    this.quality = document.createElement('select');
    this.quality.id = qualityLabel.htmlFor;
    for (const [value, label] of [['low', 'Niedrig · leicht unterwegs'], ['medium', 'Mittel · ausgewogen'], ['high', 'Hoch · alle Details']] as const) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      this.quality.append(option);
    }
    this.quality.addEventListener('change', () => {
      const value = this.quality.value;
      if (value === 'low' || value === 'medium' || value === 'high') {
        this.settings = { ...this.settings, quality: value };
        this.onChange({ ...this.settings });
      }
    }, { signal: this.events.signal });
    qualityField.append(qualityLabel, this.quality);
    this.root.append(qualityField);

    this.addRange(prefix, 'volume', 'Lautstärke', 0, 1, 0.05,
      value => `${Math.round(value * 100)} %`,
      'Diese Lichtung ist still. Die Lautstärke ist für spätere Klänge vorbereitet.');
    this.addRange(prefix, 'cameraDistance', 'Kameraabstand', 8, 20, 0.5,
      value => `${decimal.format(value)} m`);
    this.addRange(prefix, 'touchSensitivity', 'Berührungsempfindlichkeit', 0.5, 2, 0.05,
      value => `${decimal.format(value)} ×`);
    this.addRange(prefix, 'guiScale', 'Oberflächengröße', 0.85, 1.25, 0.05,
      value => `${Math.round(value * 100)} %`);
    this.update(settings);
  }

  private addRange(
    prefix: string,
    key: RangeKey,
    label: string,
    min: number,
    max: number,
    step: number,
    format: (value: number) => string,
    description?: string,
  ): void {
    const field = document.createElement('div');
    field.className = 'setting-field';
    const heading = document.createElement('div');
    heading.className = 'setting-heading';
    const name = document.createElement('label');
    const input = document.createElement('input');
    const output = document.createElement('output');
    input.type = 'range';
    input.id = `${prefix}-${key}`;
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    name.htmlFor = input.id;
    name.textContent = label;
    output.htmlFor.add(input.id);
    heading.append(name, output);
    field.append(heading, input);
    if (description) {
      const note = document.createElement('p');
      note.className = 'setting-note';
      note.id = `${input.id}-note`;
      note.textContent = description;
      input.setAttribute('aria-describedby', note.id);
      field.append(note);
    }
    input.addEventListener('input', () => {
      const value = input.valueAsNumber;
      output.value = format(value);
      input.setAttribute('aria-valuetext', output.value);
      this.settings = { ...this.settings, [key]: value };
      this.onChange({ ...this.settings });
    }, { signal: this.events.signal });
    this.ranges.set(key, { input, output, format });
    this.root.append(field);
  }

  update(settings: GameSettings): void {
    this.settings = { ...settings };
    this.quality.value = settings.quality;
    for (const [key, { input, output, format }] of this.ranges) {
      input.value = String(settings[key]);
      output.value = format(settings[key]);
      input.setAttribute('aria-valuetext', output.value);
    }
  }

  dispose(): void {
    this.events.abort();
    this.root.remove();
  }
}
