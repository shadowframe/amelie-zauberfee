export class KeyboardInput {
 private readonly keys = new Set<string>();
 private readonly abort = new AbortController();
 enabled = true;
 constructor(private readonly callbacks: { action:()=>void; jump:()=>void; menu:()=>void; movement:()=>void }) {
  const options = { signal: this.abort.signal }; window.addEventListener('keydown',this.down,options); window.addEventListener('keyup',this.up,options);
 }
 get x(): number { return Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA')); }
 get z(): number { return Number(this.keys.has('KeyS')) - Number(this.keys.has('KeyW')); }
 private readonly down = (event: KeyboardEvent): void => {
  if (event.target instanceof HTMLElement && (event.target.matches('input,select,textarea') || event.target.isContentEditable)) return;
  if (event.code === 'Escape') { if (!event.repeat) { event.preventDefault(); this.callbacks.menu(); } return; }
  if (!this.enabled) return;
  if (event.code === 'Space') {
   // Preserve native keyboard activation for focused controls.
   if (event.target instanceof HTMLElement && event.target.closest('button,a,[role="button"]')) return;
   event.preventDefault();
   if (!event.repeat) this.callbacks.jump();
   return;
  }
  if (event.code === 'KeyE') { event.preventDefault(); if (!event.repeat) this.callbacks.action(); }
  if (['KeyW','KeyA','KeyS','KeyD'].includes(event.code)) { event.preventDefault(); this.keys.add(event.code); this.callbacks.movement(); }
 };
 private readonly up = (event: KeyboardEvent): void => { this.keys.delete(event.code); };
 reset(): void { this.keys.clear(); }
 dispose(): void { this.reset(); this.abort.abort(); }
}
