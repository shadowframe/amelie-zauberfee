import { CONFIG } from '../core/Config';
import type { ColliderPoint, ColliderTriangle, Obstacle } from '../types';

/** Tests a square player footprint against a triangle projected onto the ground. */
function overlaps(x: number, z: number, r: number, t: ColliderTriangle): boolean {
  const { a, b, c } = t;
  if (x + r <= Math.min(a.x, b.x, c.x) || x - r >= Math.max(a.x, b.x, c.x) ||
      z + r <= Math.min(a.z, b.z, c.z) || z - r >= Math.max(a.z, b.z, c.z)) return false;
  const separates = (p: ColliderPoint, q: ColliderPoint) => {
    const nx = p.z - q.z, nz = q.x - p.x;
    if (Math.abs(nx) + Math.abs(nz) < 1e-8) return false;
    const center = nx * x + nz * z, radius = r * (Math.abs(nx) + Math.abs(nz));
    const pa = nx * a.x + nz * a.z, pb = nx * b.x + nz * b.z, pc = nx * c.x + nz * c.z;
    return center + radius <= Math.min(pa, pb, pc) || center - radius >= Math.max(pa, pb, pc);
  };
  return !separates(a, b) && !separates(b, c) && !separates(c, a);
}

function triangleHeight(x: number, z: number, { a, b, c }: ColliderTriangle): number | null {
  const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(det) < 1e-8) return null;
  const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det;
  const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
  if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) return null;
  return u * a.y + v * b.y + (1 - u - v) * c.y;
}

function insideSolid(x: number, z: number, feet: number, triangles: readonly ColliderTriangle[]): boolean {
  const hits: number[] = [];
  for (const t of triangles) {
    const y = triangleHeight(x, z, t);
    if (y !== null && !hits.some(hit => Math.abs(hit - y) < 1e-5)) hits.push(y);
  }
  hits.sort((a, b) => a - b);
  // A floor without an underside extends to ground level.
  if (hits.length % 2) hits.unshift(0);
  for (let i = 0; i + 1 < hits.length; i += 2) {
    if (hits[i + 1]! > feet + CONFIG.collider.stepHeight &&
        hits[i]! < feet + CONFIG.collider.playerHeight) return true;
  }
  return false;
}

export function meshBlocks(o: Obstacle, x: number, z: number, radius: number, feet: number): boolean {
  if (!o.mesh) return false;
  const localX = x - o.mesh.x, localZ = z - o.mesh.z;
  if (insideSolid(localX, localZ, feet, o.mesh.triangles)) return true;
  for (const t of o.mesh.triangles) {
    const low = Math.min(t.a.y, t.b.y, t.c.y), high = Math.max(t.a.y, t.b.y, t.c.y);
    if (high <= feet + CONFIG.collider.stepHeight || low >= feet + CONFIG.collider.playerHeight) continue;
    if (overlaps(localX, localZ, radius, t)) return true;
  }
  return false;
}

/** Height of the highest reachable surface at the player's center. */
export function meshSurface(o: Obstacle, x: number, z: number, ceiling: number): number {
  if (!o.mesh) return 0;
  x -= o.mesh.x; z -= o.mesh.z;
  let height = 0;
  for (const triangle of o.mesh.triangles) {
    const y = triangleHeight(x, z, triangle);
    if (y !== null && y <= ceiling + 1e-6 && y > height) height = y;
  }
  return height;
}
