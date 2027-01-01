import { CONFIG } from './Config';
/** The clock discards suspended time; simulation never receives a giant delta. */
export class GameLoop {
 private frame = 0;
 private previous = 0;
 private running = false;
 constructor(private readonly update: (dt: number) => void) {}
 start(): void { if (this.running) return; this.running = true; this.previous = performance.now(); this.frame = requestAnimationFrame(this.tick); }
 stop(): void { this.running = false; cancelAnimationFrame(this.frame); }
 private readonly tick = (now: number): void => {
  if (!this.running) return;
  const dt = Math.min((now - this.previous) / 1000, CONFIG.rendering.maxDelta); this.previous = now;
  this.update(dt); this.frame = requestAnimationFrame(this.tick);
 };
}
