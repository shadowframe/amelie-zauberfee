import { CONFIG } from '../core/Config';
export interface PointerCallbacks { tap: (x:number,y:number)=>void; hold: (x:number,y:number)=>void; move: (x:number,y:number)=>void; stop: ()=>void }
/** One captured primary pointer. A tap is committed only on release. */
export class TouchInput {
 private pointer: number | null = null;
 private startX = 0; private startY = 0; private x = 0; private y = 0;
 private holding = false;
 private timer: ReturnType<typeof setTimeout> | null = null;
 private readonly abort = new AbortController();
 enabled = true; sensitivity = 1;
 constructor(private readonly canvas: HTMLCanvasElement, private readonly callbacks: PointerCallbacks) {
  const options = { signal: this.abort.signal };
  canvas.addEventListener('pointerdown',this.down,options); canvas.addEventListener('pointermove',this.move,options);
  canvas.addEventListener('pointerup',this.up,options); canvas.addEventListener('pointercancel',this.cancel,options); canvas.addEventListener('lostpointercapture',this.cancel,options);
  canvas.addEventListener('contextmenu', event => event.preventDefault(),options);
 }
 get active(): boolean { return this.pointer !== null; }
 private readonly down = (event: PointerEvent): void => {
  if (!this.enabled || this.pointer !== null || !event.isPrimary || event.button !== 0) return;
  event.preventDefault(); this.pointer = event.pointerId;
  this.x = this.startX = event.clientX; this.y = this.startY = event.clientY;
  this.canvas.setPointerCapture(event.pointerId);
  this.timer = setTimeout(()=>this.beginHold(),CONFIG.input.holdMs);
 };
 private beginHold(): void { if (this.pointer === null || this.holding) return; this.clearTimer(); this.holding = true; this.callbacks.hold(this.x,this.y); }
 private readonly move = (event: PointerEvent): void => {
  if (event.pointerId !== this.pointer) return; event.preventDefault(); this.x = event.clientX; this.y = event.clientY;
  if (Math.hypot(this.x-this.startX,this.y-this.startY) >= CONFIG.input.dragThreshold / this.sensitivity) this.beginHold();
  if (this.holding) this.callbacks.move(this.x,this.y);
 };
 private readonly up = (event: PointerEvent): void => {
  if (event.pointerId !== this.pointer) return; event.preventDefault();
  const held = this.holding; this.clearTimer(); this.pointer = null; this.holding = false;
  if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
  if (held) this.callbacks.stop(); else this.callbacks.tap(event.clientX,event.clientY);
 };
 private readonly cancel = (event: PointerEvent): void => { if (event.pointerId === this.pointer) this.reset(); };
 private clearTimer(): void { if (this.timer !== null) clearTimeout(this.timer); this.timer = null; }
 reset(): void {
  const id = this.pointer; this.pointer = null; this.holding = false; this.clearTimer();
  if (id !== null && this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id);
  this.callbacks.stop();
 }
 dispose(): void { this.reset(); this.abort.abort(); }
}
