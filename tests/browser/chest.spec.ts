/// <reference lib="es2024.promise" />
import { Buffer } from 'node:buffer';
import { test, expect, type Page } from '@playwright/test';

const modelPath = '/assets/models/treasure-chest.glb';
const modelRoute = '**/assets/models/treasure-chest.glb';
const poll = { intervals: [25, 50, 100], timeout: 5000 };

interface ChestGlb {
  nodes: { name?: string; children?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; material?: number }[] }[];
  materials: { name?: string; pbrMetallicRoughness?: { baseColorTexture?: { index: number } } }[];
  textures: { source?: number }[];
  images: { bufferView?: number; mimeType?: string; uri?: string }[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number }[];
  buffers: { uri?: string }[];
}

async function snapshot(page: Page) {
  return page.evaluate(() => {
    if (!window.__game) throw new Error('Spiel nicht bereit');
    return window.__game.snapshot();
  });
}

async function expectNoGame(page: Page): Promise<void> {
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game === undefined)).toBe(true);
}

async function expectReady(page: Page): Promise<void> {
  await expect(page.locator('.asset-loading')).toHaveCount(0);
  await expect(page.getByTestId('world')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(window.__game)), poll).toBe(true);
  await expect(page.getByRole('alert')).toHaveCount(0);
}

test('echte Schatztruhen-GLB lädt Geometrie, Scharnier und eingebetteten PNG-Atlas', async ({ page }) => {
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
  const bytes = await response.body();
  expect(bytes.readUInt32LE(0)).toBe(0x46546c67);
  expect(bytes.readUInt32LE(4)).toBe(2);
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  expect(bytes.readUInt32LE(16)).toBe(0x4e4f534a);
  const jsonEnd = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, jsonEnd)) as ChestGlb;
  const root = json.nodes.find(node => node.name === 'TreasureChest');
  expect(root).toBeDefined();
  expect(root!.children?.map(index => json.nodes[index]!.name)).toEqual(expect.arrayContaining(['ChestBody', 'Lid']));
  expect(json.materials.map(material => material.name)).toContain('ChestShell');
  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      expect(primitive.attributes.POSITION).toBeDefined();
      expect(primitive.attributes.TEXCOORD_0).toBeDefined();
      expect(primitive.material).toBeDefined();
      const texture = json.materials[primitive.material!]!.pbrMetallicRoughness?.baseColorTexture;
      expect(texture).toBeDefined();
      expect(json.textures[texture!.index]!.source).toBe(0);
    }
  }
  expect(json.images).toHaveLength(1);
  const image = json.images[0]!;
  expect(image.mimeType).toBe('image/png');
  expect(image.uri).toBeUndefined();
  expect(image.bufferView).toBeDefined();
  for (const buffer of json.buffers) expect(buffer.uri).toBeUndefined();
  const view = json.bufferViews[image.bufferView!]!;
  expect(view.buffer).toBe(0);
  expect(bytes.readUInt32LE(jsonEnd + 4)).toBe(0x004e4942);
  const binary = bytes.subarray(jsonEnd + 8, jsonEnd + 8 + bytes.readUInt32LE(jsonEnd));
  const offset = view.byteOffset ?? 0;
  expect(view.byteLength).toBeGreaterThan(8);
  expect(offset + view.byteLength).toBeLessThanOrEqual(binary.length);
  expect(binary.subarray(offset, offset + 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  await expectReady(page);
  expect((await snapshot(page)).chest).toEqual({ open: false, lidAngle: 0 });
  expect(textureRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test('verzögerte Schatztruhe sperrt den Start auch nach gelieferter Chibi-GLB', async ({ page }) => {
  const { promise: gate, resolve: release } = Promise.withResolvers<void>();
  await page.route(modelRoute, async route => {
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  const requested = page.waitForRequest(modelRoute);
  const chibi = page.waitForResponse(response => new URL(response.url()).pathname === '/assets/models/amelie-chibi.glb');
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await requested;
    const readyChibi = await chibi;
    expect(readyChibi.status()).toBe(200);
    await readyChibi.finished();
    const loading = page.locator('.asset-loading[role="status"]');
    await expect(loading).toBeVisible();
    await expect(loading).toHaveText('Chibi und Schatztruhe werden geladen …');
    await expectNoGame(page);
  } finally {
    release();
  }
  await expectReady(page);
});

test('fehlende Schatztruhe zeigt einen sichtbaren Modellfehler ohne Spielstart', async ({ page }) => {
  await page.route(modelRoute, route => route.fulfill({
    status: 404, contentType: 'text/plain', body: 'Schatztruhe nicht gefunden',
  }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText(
    'Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.',
  );
  await expectNoGame(page);
});

test('E und Action-Button bewegen den echten Deckel; Zurücksetzen schließt die Truhe', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expectReady(page);
  await expect(page.getByTestId('action-button')).toBeDisabled();
  expect((await snapshot(page)).chest).toEqual({ open: false, lidAngle: 0 });
  await page.keyboard.down('d');
  try {
    await expect.poll(async () => (await snapshot(page)).x, poll).toBeGreaterThan(1.2);
  } finally {
    await page.keyboard.up('d');
  }
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBe(0);
  await page.keyboard.down('w');
  try {
    await expect.poll(async () => (await snapshot(page)).interaction, poll).toBe('chest');
  } finally {
    await page.keyboard.up('w');
  }
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBe(0);
  await expect(page.getByTestId('action-button')).toBeEnabled();
  await page.keyboard.press('e');
  await expect.poll(async () => (await snapshot(page)).chest.open, poll).toBe(true);
  await expect.poll(async () => (await snapshot(page)).chest.lidAngle, poll).toBeLessThan(-0.8);
  await expect.poll(async () => (await snapshot(page)).animation, poll).toBe('Idle');
  await page.getByTestId('action-button').click();
  await expect.poll(async () => (await snapshot(page)).chest.open, poll).toBe(false);
  await expect.poll(async () => Math.abs((await snapshot(page)).chest.lidAngle), poll).toBeLessThan(0.03);
  await expect.poll(async () => (await snapshot(page)).animation, poll).toBe('Idle');
  await page.keyboard.press('e');
  await expect.poll(async () => (await snapshot(page)).chest.open, poll).toBe(true);
  await expect.poll(async () => (await snapshot(page)).chest.lidAngle, poll).toBeLessThan(-0.8);
  await page.getByTestId('menu-button').click();
  await page.getByRole('button', { name: 'Spiel zurücksetzen', exact: true }).click();
  await expect.poll(async () => (await snapshot(page)).chest, poll).toEqual({ open: false, lidAngle: 0 });
  expect((await snapshot(page)).x).toBe(0);
  expect((await snapshot(page)).z).toBe(2.5);
  expect(errors).toEqual([]);
});
