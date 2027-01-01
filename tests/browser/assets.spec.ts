/// <reference lib="es2024.promise" />
import { Buffer } from 'node:buffer';
import { test, expect, type Page } from '@playwright/test';

const modelPath = '/assets/models/amelie-chibi.glb';
const modelRoute = '**/assets/models/amelie-chibi.glb';
const jsonChunkType = 0x4e4f534a;
const binaryChunkType = 0x004e4942;

interface GlbDocument {
  nodes: { name?: string }[];
  skins?: { joints: number[] }[];
  animations?: unknown[];
  meshes: { primitives: { attributes: Record<string, number>; material?: number }[] }[];
  materials: { pbrMetallicRoughness?: { baseColorTexture?: { index: number } } }[];
  textures: { source?: number }[];
  images: { bufferView?: number; mimeType?: string; uri?: string }[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number }[];
  buffers: { uri?: string }[];
}

function readGlb(bytes: Buffer): { json: GlbDocument; tail: Buffer } {
  expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
  expect(bytes.readUInt32LE(4)).toBe(2);
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  expect(bytes.readUInt32LE(16)).toBe(jsonChunkType);
  const jsonEnd = 20 + bytes.readUInt32LE(12);
  return {
    json: JSON.parse(bytes.toString('utf8', 20, jsonEnd)) as GlbDocument,
    tail: bytes.subarray(jsonEnd),
  };
}

function rewriteGlb(bytes: Buffer, update: (json: GlbDocument) => void): Buffer {
  const { json, tail } = readGlb(bytes);
  update(json);
  const encoded = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonChunk = Buffer.alloc(8 + Math.ceil(encoded.length / 4) * 4, 0x20);
  jsonChunk.writeUInt32LE(jsonChunk.length - 8, 0);
  jsonChunk.writeUInt32LE(jsonChunkType, 4);
  encoded.copy(jsonChunk, 8);
  const header = Buffer.from(bytes.subarray(0, 12));
  header.writeUInt32LE(header.length + jsonChunk.length + tail.length, 8);
  return Buffer.concat([header, jsonChunk, tail]);
}

function withoutRightArm(bytes: Buffer): Buffer {
  let found = false;
  const result = rewriteGlb(bytes, json => {
    const joints = new Set(json.skins?.flatMap(skin => skin.joints));
    const arm = json.nodes.find((node, index) => node.name === 'RightArm' && !joints.has(index));
    if (!arm) return;
    arm.name = 'MissingRightArm';
    found = true;
  });
  if (!found) throw new Error('Die echte Chibi-GLB muss den Pivot RightArm enthalten.');
  return result;
}

function withoutAnimations(bytes: Buffer): Buffer {
  return rewriteGlb(bytes, json => { json.animations = []; });
}

async function expectNoGame(page: Page): Promise<void> {
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game === undefined)).toBe(true);
}

async function expectReady(page: Page): Promise<void> {
  await expect(page.locator('.asset-loading')).toHaveCount(0);
  await expect(page.locator('canvas[data-testid="world"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(window.__game))).toBe(true);
  await expect(page.getByRole('alert')).toHaveCount(0);
}

test('echte Chibi-GLB mit eingebettetem Farbatlas startet das Spiel', async ({ page }) => {
  const errors: string[] = [];
  const textureRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/assets/textures/')) textureRequests.push(request.url());
  });
  const loaded = page.waitForResponse(response => new URL(response.url()).pathname === modelPath);
  await page.goto('/');
  const response = await loaded;
  expect(response.status()).toBe(200);
  const { json, tail } = readGlb(await response.body());
  expect(json.nodes.map(node => node.name)).toEqual(expect.arrayContaining([
    'AmelieChibi', 'Body', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg',
  ]));
  expect(json.meshes.length).toBeGreaterThan(0);
  expect(json.materials).toHaveLength(1);
  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      expect(primitive.attributes.JOINTS_0).toBeDefined();
      expect(primitive.attributes.WEIGHTS_0).toBeDefined();
      expect(primitive.attributes.TEXCOORD_0).toBeDefined();
      expect(primitive.material).toBe(0);
    }
  }
  expect(json.materials[0]!.pbrMetallicRoughness?.baseColorTexture?.index).toBe(0);
  expect(json.textures[0]!.source).toBe(0);
  expect(json.images).toHaveLength(1);
  const image = json.images[0]!;
  expect(image.mimeType).toBe('image/png');
  expect(image.uri).toBeUndefined();
  expect(image.bufferView).toBeDefined();
  for (const buffer of json.buffers) expect(buffer.uri).toBeUndefined();
  const imageView = json.bufferViews[image.bufferView!]!;
  expect(imageView.buffer).toBe(0);
  expect(tail.readUInt32LE(4)).toBe(binaryChunkType);
  const binary = tail.subarray(8, 8 + tail.readUInt32LE(0));
  const imageOffset = imageView.byteOffset ?? 0;
  expect(imageView.byteLength).toBeGreaterThan(8);
  expect(imageOffset + imageView.byteLength).toBeLessThanOrEqual(binary.length);
  expect(binary.subarray(imageOffset, imageOffset + 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  await expectReady(page);
  expect(textureRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test('sichtbarer Ladestatus sperrt das Spiel bis die echte GLB bereit ist', async ({ page }) => {
  const { promise: gate, resolve: release } = Promise.withResolvers<void>();
  await page.route(modelRoute, async route => {
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  const requested = page.waitForRequest(modelRoute);
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await requested;
    const loading = page.locator('.asset-loading[role="status"]');
    await expect(loading).toBeVisible();
    await expect(loading).toContainText('Chibi und Schatztruhe werden geladen …');
    await expectNoGame(page);
  } finally {
    release();
  }
  await expectReady(page);
});

test('fehlende GLB zeigt einen Chibi-Fehler statt einer spielbaren Ersatzfigur', async ({ page }) => {
  await page.route(modelRoute, route => route.fulfill({
    status: 404, contentType: 'text/plain', body: 'Chibi nicht gefunden',
  }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Chibi');
  await expectNoGame(page);
});

test('echte stone.glb mit eingebettetem Farbatlas startet das Spiel', async ({ page }) => {
  const loaded = page.waitForResponse(response => new URL(response.url()).pathname === '/assets/models/stone.glb');
  await page.goto('/');
  const response = await loaded;
  expect(response.status()).toBe(200);
  const { json } = readGlb(await response.body());
  expect(json.materials[0]?.pbrMetallicRoughness?.baseColorTexture?.index).toBe(0);
  expect(json.textures[0]?.source).toBe(0);
  expect(json.images).toHaveLength(1);
  expect(json.images[0]).toMatchObject({ mimeType: 'image/png', bufferView: expect.any(Number) });
  expect(json.images[0]?.uri).toBeUndefined();
  await expectReady(page);
});

for (const [file, pivot] of [
  ['bush.glb', 'BushLight'], ['flower-patch.glb', 'FlowersYellow'], ['hedge.glb', 'HedgeTop'], ['road.glb', 'RoadCrossing'],
  ['stone.glb', 'StoneCluster'], ['house.glb', 'RearVeranda'],
] as const) {
  test(`${file} ist für den Spielstart erforderlich`, async ({ page }) => {
    await page.route(`**/assets/models/${file}`, route => route.fulfill({ status: 404, body: 'Nicht gefunden' }));
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden.');
    await expectNoGame(page);
  });

  test(`${file} ohne benötigten Pivot verhindert den Spielstart`, async ({ page }) => {
    await page.route(`**/assets/models/${file}`, async route => {
      const response = await route.fetch();
      const body = rewriteGlb(await response.body(), json => {
        const node = json.nodes.find(item => item.name === pivot);
        if (!node) throw new Error(`Pivot ${pivot} fehlt bereits.`);
        node.name = 'MissingPivot';
      });
      await route.fulfill({ status: 200, contentType: 'model/gltf-binary', body });
    });
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden.');
    await expectNoGame(page);
  });
}

for (const delayedFile of ['bush.glb', 'hedge.glb', 'road.glb', 'stone.glb', 'house.glb']) {
  test(`${delayedFile} sperrt den Spielstart während die Weltmodelle parallel laden`, async ({ page }) => {
    const { promise: gate, resolve: release } = Promise.withResolvers<void>();
    const bushRoute = '**/assets/models/bush.glb';
    const patchRoute = '**/assets/models/flower-patch.glb';
    const hedgeRoute = '**/assets/models/hedge.glb';
    const roadRoute = '**/assets/models/road.glb';
    await page.route(`**/assets/models/${delayedFile}`, async route => {
      const response = await route.fetch();
      await gate;
      await route.fulfill({ response });
    });
    const bushRequested = page.waitForRequest(bushRoute);
    const patchRequested = page.waitForRequest(patchRoute);
    const hedgeRequested = page.waitForRequest(hedgeRoute);
    const roadRequested = page.waitForRequest(roadRoute);
    const stoneRequested = page.waitForRequest('**/assets/models/stone.glb');
    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await Promise.all([bushRequested, patchRequested, hedgeRequested, roadRequested, stoneRequested]);
      await expect(page.locator('.asset-loading[role="status"]')).toBeVisible();
      await expectNoGame(page);
    } finally {
      release();
    }
    await expectReady(page);
  });
}

test('fehlende Blender-Clips verhindern den Spielstart sichtbar', async ({ page }) => {
  await page.route(modelRoute, async route => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.fulfill({
      status: 200,
      contentType: 'model/gltf-binary',
      body: withoutAnimations(await response.body()),
    });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Chibi');
  await expectNoGame(page);
});

test('fehlender erforderlicher Pivot verhindert den Spielstart sichtbar', async ({ page }) => {
  await page.route(modelRoute, async route => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.fulfill({
      status: 200,
      contentType: 'model/gltf-binary',
      body: withoutRightArm(await response.body()),
    });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Chibi');
  await expectNoGame(page);
});
