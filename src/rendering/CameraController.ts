import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { CONFIG } from '../core/Config';

export class CameraController {
  readonly camera = new PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 100);
  private readonly target = new Vector3();
  private readonly lookTarget = new Vector3();
  private distance = 12;
  private desiredDistance = 12;
  private portraitScale = 1;
  private initialized = false;

  constructor() {
    this.camera.position.set(0, this.distance * CONFIG.camera.heightRatio, this.distance);
    this.camera.lookAt(this.target);
  }

  resize(width: number, height: number): void {
    const aspect = Math.max(1, width) / Math.max(1, height);
    this.camera.aspect = aspect;
    this.portraitScale = MathUtils.clamp(1 / Math.sqrt(aspect), 1, 1.55);
    this.camera.fov = aspect < 1 ? 48 : CONFIG.camera.fov;
    this.camera.updateProjectionMatrix();
    this.placeCamera();
  }

  update(position: Vector3, dt: number): void {
    if (!this.initialized) {
      this.snap(position);
      return;
    }
    const blend = -Math.expm1(-CONFIG.camera.followRate * Math.max(0, dt));
    this.target.lerp(position, blend);
    this.distance = MathUtils.lerp(this.distance, this.desiredDistance, blend);
    this.placeCamera();
  }

  snap(position: Vector3): void {
    this.target.copy(position);
    this.distance = this.desiredDistance;
    this.initialized = true;
    this.placeCamera();
  }

  setDistance(distance: number): void {
    this.desiredDistance = Math.max(1, distance);
  }

  private placeCamera(): void {
    const distance = this.distance * this.portraitScale;
    this.camera.position.set(this.target.x, this.target.y + distance * CONFIG.camera.heightRatio, this.target.z + distance);
    this.lookTarget.copy(this.target);
    this.lookTarget.y += 0.55;
    this.camera.lookAt(this.lookTarget);
  }
}
