/// <reference lib="es2024.promise" />
import { test, expect } from '@playwright/test';

const route = '**/assets/models/tree.glb';

test('der Spielstart wartet auf den Baum', async ({ page }) => {
  const { promise: gate, resolve: release } = Promise.withResolvers<void>();
  await page.route(route, async request => {
    const response = await request.fetch();
    await gate;
    await request.fulfill({ response });
  });
  const requested = page.waitForRequest(route);
  const chibi = page.waitForResponse(response => new URL(response.url()).pathname === '/assets/models/amelie-chibi.glb');
  const chest = page.waitForResponse(response => new URL(response.url()).pathname === '/assets/models/treasure-chest.glb');
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await requested;
    await Promise.all([(await chibi).finished(), (await chest).finished()]);
    await expect(page.locator('.asset-loading[role="status"]')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await page.evaluate(() => window.__game)).toBeUndefined();
  } finally {
    release();
  }
  await expect(page.getByTestId('world')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const failure of ['missing', 'invalid'] as const) {
  test(`${failure === 'missing' ? 'fehlender' : 'ungültiger'} Baum verhindert den Spielstart`, async ({ page }) => {
    await page.route(route, request => request.fulfill(failure === 'missing'
      ? { status: 404, body: 'Baum nicht gefunden' }
      : { status: 200, contentType: 'model/gltf-binary', body: 'keine GLB' }));
    await page.goto('/');
    await expect(page.getByRole('alert')).toHaveText('Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.');
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await page.evaluate(() => window.__game)).toBeUndefined();
  });
}
