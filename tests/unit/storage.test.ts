import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/core/Config';
import { StorageSystem, type StorageBackend } from '../../src/systems/StorageSystem';
import type { SavedGame } from '../../src/types';

function backend(value: string | null = null): StorageBackend {
  return { getItem: () => value, setItem: (_key, data) => { value = data; }, removeItem: () => { value = null; } };
}

const freshSave: SavedGame = { version: 2, level: 'clearing', positions: {}, settings: DEFAULT_SETTINGS };

describe('Speicherung', () => {
  it.each(['classic', 'dress', 'chibi'])('übernimmt Position und GUI alter Spielstände mit %s in die Lichtung', character => {
    const raw = JSON.stringify({ version: 1, settings: { ...DEFAULT_SETTINGS, character, guiScale: 1.25 }, position: { x: 1, z: 2 } });
    expect(new StorageSystem(backend(raw)).load()).toEqual({
      version: 2, level: 'clearing', positions: { clearing: { x: 1, z: 2 } }, settings: { ...DEFAULT_SETTINGS, guiScale: 1.25 },
    });
  });

  it('persistiert aktives Level, getrennte Positionen und gemeinsame Einstellungen', () => {
    const b = backend();
    const storage = new StorageSystem(b);
    const saved: SavedGame = {
      version: 2, level: 'flower-garden',
      positions: { clearing: { x: 2, z: -3 }, 'flower-garden': { x: 15, z: 0 } },
      settings: { ...DEFAULT_SETTINGS, statusCollapsed: true, cameraDistance: 17 },
    };
    storage.save(saved);
    expect(new StorageSystem(b).load()).toEqual(saved);
    storage.clear();
    expect(new StorageSystem(b).load()).toEqual(freshSave);
  });

  it('behandelt ungültiges JSON, Schema, Level und Zahlen', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(new StorageSystem(backend('{')).load()).toEqual(freshSave);
      expect(new StorageSystem(backend('{"version":999}')).load()).toEqual(freshSave);
      const raw = JSON.stringify({
        version: 2, level: 'constructor',
        positions: { clearing: { x: 15, z: 0 }, 'flower-garden': { x: 'bad', z: 0 }, removed: { x: 1, z: 1 } },
        settings: { cameraDistance: -5, guiScale: 99, volume: 'bad', quality: 'ultra' },
      });
      expect(new StorageSystem(backend(raw)).load()).toEqual({
        ...freshSave, settings: { ...DEFAULT_SETTINGS, cameraDistance: 8, guiScale: 1.25 },
      });
    } finally { warn.mockRestore(); }
  });

  it('bleibt ohne Speicher und bei gesperrtem Speicher spielbar', () => {
    expect(new StorageSystem(null).load()).toEqual(freshSave);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const storage = new StorageSystem({
        getItem: () => { throw new Error('denied'); },
        setItem: () => { throw new Error('quota'); },
        removeItem: () => { throw new Error('denied'); },
      });
      expect(storage.load()).toEqual(freshSave);
      storage.save(freshSave);
      storage.clear();
      expect(warn).toHaveBeenCalledTimes(3);
    } finally { warn.mockRestore(); }
  });
});
