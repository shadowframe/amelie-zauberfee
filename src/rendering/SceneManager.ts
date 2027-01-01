import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Line,
  Mesh,
  Points,
  Scene,
  Texture,
} from 'three';
import type { BufferGeometry, Material } from 'three';

export class SceneManager {
  readonly scene = new Scene();

  constructor() {
    this.scene.background = new Color('#e6eadf');
    this.scene.fog = new Fog('#e6eadf', 25, 58);
    this.scene.add(new HemisphereLight('#fff8df', '#678874', 2.4));

    const sun = new DirectionalLight('#fff1cf', 3.2);
    sun.position.set(-8, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -19;
    sun.shadow.camera.right = 19;
    sun.shadow.camera.top = 19;
    sun.shadow.camera.bottom = -19;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 50;
    sun.shadow.normalBias = 0.035;
    sun.shadow.bias = -0.00015;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target);

    const sky = new DirectionalLight('#c2e6df', 0.65);
    sky.position.set(6, 8, -9);
    this.scene.add(sky);
  }

  dispose(): void {
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    const textures = new Set<Texture>();
    this.scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Line || object instanceof Points) {
        geometries.add(object.geometry);
        if (Array.isArray(object.material)) {
          for (const material of object.material) materials.add(material);
        } else {
          materials.add(object.material);
        }
      }
      if (object instanceof DirectionalLight) object.shadow.dispose();
    });
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) textures.add(value);
      }
      material.dispose();
    }
    if (this.scene.background instanceof Texture) textures.add(this.scene.background);
    if (this.scene.environment) textures.add(this.scene.environment);
    for (const geometry of geometries) geometry.dispose();
    for (const texture of textures) texture.dispose();
    this.scene.clear();
  }
}
