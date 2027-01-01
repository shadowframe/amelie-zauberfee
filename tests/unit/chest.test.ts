import { describe, expect, it } from 'vitest';
import { Box3, Mesh, MeshStandardMaterial } from 'three';
import { ChestModel } from '../../src/entities/ChestModel';
import { loadScene } from '../helpers/loadScene';

function materials(model: ChestModel): MeshStandardMaterial[] {
  const surfaces = new Set<MeshStandardMaterial>();
  model.root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material instanceof MeshStandardMaterial) surfaces.add(material);
    }
  });
  return [...surfaces];
}

function advance(model: ChestModel, seconds: number, hz: number): void {
  for (let frame = 0; frame < seconds * hz; frame++) model.update(1 / hz);
}

describe('Texturierte Schatztruhe', () => {
  it('bewahrt geschlossene Form, UVs und den rückwärtigen Deckelscharnier-Pivot', async () => {
    const model = new ChestModel(await loadScene('treasure-chest.glb'));
    try {
      const bounds = new Box3().setFromObject(model.root);
      for (const [actual, expected] of [
        [bounds.min.x, -0.51], [bounds.min.y, -0.065], [bounds.min.z, -0.425],
        [bounds.max.x, 0.51], [bounds.max.y, 0.7605], [bounds.max.z, 0.4635],
      ] as const) expect(actual).toBeCloseTo(expected, 5);
      const root = model.root.getObjectByName('TreasureChest');
      const body = model.root.getObjectByName('ChestBody');
      expect(root).toBeDefined();
      expect(body?.parent).toBe(root);
      expect(model.lid.parent).toBe(root);
      expect(model.lid.position.x).toBeCloseTo(0, 5);
      expect(model.lid.position.y).toBeCloseTo(0.59, 5);
      expect(model.lid.position.z).toBeCloseTo(-0.4, 5);
      expect(model.lid.rotation.x).toBe(0);
      expect(model.isOpen).toBe(false);
      model.root.traverse(object => {
        if (!(object instanceof Mesh)) return;
        const uv = object.geometry.getAttribute('uv');
        expect(uv.count).toBe(object.geometry.getAttribute('position').count);
        for (let index = 0; index < uv.count; index++) {
          expect(uv.getX(index)).toBeGreaterThanOrEqual(0);
          expect(uv.getX(index)).toBeLessThanOrEqual(1);
          expect(uv.getY(index)).toBeGreaterThanOrEqual(0);
          expect(uv.getY(index)).toBeLessThanOrEqual(1);
        }
      });
    } finally {
      model.dispose();
    }
  });

  it('öffnet und schließt bei 30 und 120 Hz gleich schnell am echten Scharnier', async () => {
    const slow = new ChestModel(await loadScene('treasure-chest.glb'));
    const fast = new ChestModel(await loadScene('treasure-chest.glb'));
    try {
      for (const model of [slow, fast]) model.setOpen(true);
      advance(slow, 0.5, 30);
      advance(fast, 0.5, 120);
      expect(slow.isOpen).toBe(true);
      expect(fast.isOpen).toBe(true);
      expect(slow.lid.rotation.x).toBeCloseTo(fast.lid.rotation.x, 8);
      expect(slow.lid.rotation.x).toBeCloseTo(-1.12, 1);
      for (const model of [slow, fast]) model.setOpen(false);
      advance(slow, 0.5, 30);
      advance(fast, 0.5, 120);
      expect(slow.isOpen).toBe(false);
      expect(fast.isOpen).toBe(false);
      expect(slow.lid.rotation.x).toBeCloseTo(fast.lid.rotation.x, 8);
      expect(slow.lid.rotation.x).toBeCloseTo(0, 1);
    } finally {
      slow.dispose();
      fast.dispose();
    }
  });

  it('färbt nur die Schale und setzt Deckel sowie ursprüngliche Materialfarben zurück', async () => {
    const model = new ChestModel(await loadScene('treasure-chest.glb'));
    try {
      const surfaces = materials(model);
      const shell = surfaces.find(material => material.name === 'ChestShell');
      expect(shell).toBeDefined();
      const originalShell = shell!.color.clone();
      expect(originalShell.getHexString()).toBe('367e73');
      const trim = surfaces.filter(material => material !== shell);
      expect(trim.length).toBeGreaterThan(0);
      const originalTrim = trim.map(material => material.color.clone());
      model.setOpen(true);
      advance(model, 0.5, 60);
      expect(shell!.color.getHexString()).toBe('b9a05f');
      trim.forEach((material, index) => expect(material.color.equals(originalTrim[index]!)).toBe(true));
      model.reset();
      expect(model.isOpen).toBe(false);
      expect(model.lid.rotation.x).toBe(0);
      expect(shell!.color.equals(originalShell)).toBe(true);
      trim.forEach((material, index) => expect(material.color.equals(originalTrim[index]!)).toBe(true));
      advance(model, 0.5, 60);
      expect(model.lid.rotation.x).toBe(0);
    } finally {
      model.dispose();
    }
  });

  it('weist einen fehlenden Deckel-Pivot verständlich zurück', async () => {
    const scene = await loadScene('treasure-chest.glb');
    const lid = scene.getObjectByName('Lid');
    if (!lid) throw new Error('Die echte Schatztruhen-GLB muss Lid enthalten.');
    lid.name = 'RemovedLid';
    expect(() => new ChestModel(scene)).toThrow('Lid');
  });
});
