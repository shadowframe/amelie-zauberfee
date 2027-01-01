import {
  ACESFilmicToneMapping,
  DirectionalLight,
  PCFSoftShadowMap,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import type { Camera, Scene } from 'three';
import { CONFIG } from '../core/Config';
import type { GameSettings } from '../types';

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private quality: GameSettings['quality'];
  private readonly configuredScenes = new WeakMap<Scene, GameSettings['quality']>();

  constructor(private readonly container: HTMLElement, settings: GameSettings) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.setAttribute('aria-label', 'Amélies Lichtung – dreidimensionale Spielwelt');
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.quality = settings.quality;
    this.container.append(this.canvas);
    this.applySettings(settings);
  }

  resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const cap = this.quality === 'low' ? 1 : this.quality === 'medium' ? 1.5 : CONFIG.rendering.maxDpr;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.renderer.setSize(width, height, false);
  }

  applySettings(settings: GameSettings): void {
    this.quality = settings.quality;
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  render(scene: Scene, camera: Camera): void {
    if (this.configuredScenes.get(scene) !== this.quality) {
      const size = this.quality === 'high' ? 2048 : 1024;
      scene.traverse((object) => {
        if (!(object instanceof DirectionalLight) || !object.castShadow) return;
        if (object.shadow.mapSize.x === size && object.shadow.mapSize.y === size) return;
        object.shadow.mapSize.set(size, size);
        object.shadow.map?.dispose();
        object.shadow.map = null;
        object.shadow.needsUpdate = true;
      });
      this.configuredScenes.set(scene, this.quality);
    }
    this.renderer.render(scene, camera);
  }

  dispose(): void {
    this.renderer.dispose();
    this.canvas.remove();
  }
}
