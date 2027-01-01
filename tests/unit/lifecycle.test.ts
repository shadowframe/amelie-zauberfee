import { afterEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { GameLoop } from '../../src/core/GameLoop';
import { CameraController } from '../../src/rendering/CameraController';

afterEach(() => vi.restoreAllMocks());

describe('Kamera', () => {
  it('folgt bei verschiedenen Bildraten gleichmäßig und zoomt ohne Sprung', () => {
    const slow = new CameraController(), fast = new CameraController();
    const start = new Vector3(), goal = new Vector3(3, 0, 2);
    slow.snap(start); fast.snap(start);
    const initial = slow.camera.position.clone();
    slow.setDistance(20); fast.setDistance(20);
    expect(slow.camera.position.equals(initial)).toBe(true);
    for (let i = 0; i < 30; i++) slow.update(goal, 1 / 30);
    for (let i = 0; i < 120; i++) fast.update(goal, 1 / 120);
    expect(slow.camera.position.distanceTo(fast.camera.position)).toBeLessThan(0.00001);
    expect(slow.camera.position.x).toBeGreaterThan(2.9);
    expect(slow.camera.position.z).toBeLessThan(22);
  });

  it('passt Perspektive in kleinem Hoch- und Querformat ohne ungültige Projektion an', () => {
    const camera = new CameraController();
    for (const [width, height] of [[320, 568], [568, 320]] as const) {
      camera.resize(width, height);
      expect(camera.camera.aspect).toBeCloseTo(width / height);
      expect(camera.camera.projectionMatrix.elements.every(Number.isFinite)).toBe(true);
      camera.snap(new Vector3(1, 0, 1));
      expect(camera.camera.position.y).toBeGreaterThan(0);
    }
  });
});

describe('Spieluhr', () => {
  it('begrenzt Delta, entfernt RAF bei Pause und simuliert suspendierte Zeit nicht nach', () => {
    const pending = new Map<number, FrameRequestCallback>();
    let next = 0, now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { pending.set(++next, callback); return next; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => { pending.delete(id); });
    const update = vi.fn(), loop = new GameLoop(update);
    function frame(time: number): void {
      const entry = pending.entries().next().value as [number, FrameRequestCallback] | undefined;
      if (!entry) throw new Error('Kein Frame geplant');
      pending.delete(entry[0]); entry[1](time);
    }
    try {
      loop.start(); loop.start(); expect(pending.size).toBe(1);
      frame(1000); expect(update).toHaveBeenLastCalledWith(0.05);
      loop.stop(); expect(pending.size).toBe(0);
      now = 60000; loop.start(); frame(60016);
      expect(update).toHaveBeenLastCalledWith(0.016);
      loop.stop();
    } finally { vi.unstubAllGlobals(); }
  });
});
