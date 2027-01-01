import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AnimationClip, Group } from 'three';

/** Real GLB geometry in Node; real embedded PNG decoding is covered in the browser. */
export async function loadScene(filename: string, onAnimations?: (animations: AnimationClip[]) => void): Promise<Group> {
  const bytes = await readFile(new URL('../../public/assets/models/' + filename, import.meta.url));
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength)) as {
    materials?: Array<{ pbrMetallicRoughness?: { baseColorTexture?: unknown } }>;
  };
  for (const material of json.materials ?? []) {
    if (material.pbrMetallicRoughness) delete material.pbrMetallicRoughness.baseColorTexture;
  }
  const encoded = Buffer.from(JSON.stringify(json));
  const jsonBytes = Buffer.alloc(Math.ceil(encoded.length / 4) * 4, 0x20);
  encoded.copy(jsonBytes);
  const binaryChunk = bytes.subarray(20 + jsonLength);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + jsonBytes.length + binaryChunk.length, 8);
  header.writeUInt32LE(jsonBytes.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  const glb = Buffer.concat([header, jsonBytes, binaryChunk]);
  const data = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer;
  const gltf = await new GLTFLoader().parseAsync(data, '');
  onAnimations?.(gltf.animations);
  return gltf.scene;
}
