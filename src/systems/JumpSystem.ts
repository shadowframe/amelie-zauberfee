import { CONFIG } from '../core/Config';

/** Height is the world-space elevation of the feet, including standing on a surface. */
export class JumpSystem {
  height = 0;
  private velocity = 0;
  private grounded = true;

  jump(): boolean {
    if (!this.grounded) return false;
    this.velocity = CONFIG.jump.velocity;
    this.grounded = false;
    return true;
  }

  jumpTo(surface: number): boolean {
    if (!this.grounded || surface <= this.height) return false;
    const rise = surface - this.height + CONFIG.collider.autoJumpClearance;
    this.velocity = Math.sqrt(2 * CONFIG.jump.gravity * rise);
    this.grounded = false;
    return true;
  }

  update(dt: number, surface = 0): void {
    if (dt <= 0) return;
    if (this.grounded && Math.abs(this.height - surface) < 1e-6) return;
    const next = this.height + this.velocity * dt - 0.5 * CONFIG.jump.gravity * dt * dt;
    this.velocity -= CONFIG.jump.gravity * dt;
    if (next <= surface && this.velocity <= 0) {
      this.height = surface;
      this.velocity = 0;
      this.grounded = true;
    } else {
      this.height = next;
      this.grounded = false;
    }
  }

  reset(): void {
    this.height = 0;
    this.velocity = 0;
    this.grounded = true;
  }
}
