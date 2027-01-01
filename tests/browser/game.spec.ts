import { test, expect, type Page } from '@playwright/test';

const errors = new WeakMap<Page, string[]>();
const poll = { intervals: [25, 50, 100], timeout: 5000 };
async function snapshot(page: Page) {
  return page.evaluate(() => {
    if (!window.__game) throw new Error('Spiel nicht bereit');
    return window.__game.snapshot();
  });
}
async function settle(page: Page) {
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBe(0);
}
async function reset(page: Page) {
  await page.getByTestId('menu-button').click();
  await page.getByRole('button', { name: 'Spiel zurücksetzen', exact: true }).click();
  await settle(page);
}
async function walkRight(page: Page) {
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).x, poll).toBeGreaterThan(1.2);
  await page.keyboard.up('d');
  await settle(page);
}
async function settings(page: Page) {
  const button = page.getByRole('button', { name: 'Einstellungen', exact: true });
  if (await button.getAttribute('aria-expanded') === 'false') await button.click();
}

test.beforeEach(async ({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on('pageerror', error => messages.push(error.message));
  await page.goto('/');
  await expect(page.getByTestId('world')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(window.__game)), poll).toBe(true);
});
test.afterEach(({ page }) => { expect(errors.get(page)).toEqual([]); });

test('Spielwelt und sichere GUI-Flächen', async ({ page }) => {
  await expect(page.getByTestId('menu-button')).toBeVisible();
  const size = await page.getByTestId('world').evaluate(canvas => ({
    width: (canvas as HTMLCanvasElement).width,
    height: (canvas as HTMLCanvasElement).height,
  }));
  expect(size.width).toBeGreaterThan(0);
  expect(size.height).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('kurzes Antippen setzt ein Ziel, erreicht es und stoppt', async ({ page, isMobile }) => {
  const before = await snapshot(page);
  const box = await page.getByTestId('world').boundingBox();
  if (!box) throw new Error('Kein Canvas');
  const x = box.width * 0.36, y = box.height * 0.65;
  if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await expect.poll(async () => {
    const s = await snapshot(page);
    return Math.hypot(s.x - before.x, s.z - before.z);
  }, poll).toBeGreaterThan(0.3);
  await settle(page);
  const stopped = await snapshot(page);
  // Deliberate observation interval: prove motion does not resume after release.
  await page.waitForTimeout(160);
  expect((await snapshot(page)).x).toBeCloseTo(stopped.x, 4);
});

test('Halten, Ziehen und Loslassen mit echtem Pointer', async ({ page, isMobile }) => {
  const box = await page.getByTestId('world').boundingBox();
  if (!box) throw new Error('Kein Canvas');
  const x = box.width * 0.25, y = box.height * 0.64;
  const cdp = isMobile ? await page.context().newCDPSession(page) : null;
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  else { await page.mouse.move(x, y); await page.mouse.down(); }
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBeGreaterThan(0.1);
  const left = await snapshot(page);
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.width * 0.75, y }] });
  else await page.mouse.move(box.width * 0.75, y);
  await expect.poll(async () => (await snapshot(page)).x - left.x, poll).toBeGreaterThan(0.15);
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.mouse.up();
  await settle(page);
  const stopped = await snapshot(page);
  await page.waitForTimeout(160);
  expect((await snapshot(page)).x).toBeCloseTo(stopped.x, 5);
  await cdp?.detach();
});

test('WASD, normalisierte Diagonalen und Konfliktfreiheit', async ({ page }) => {
  // A queued tap must never resume after keyboard control takes over.
  const box = await page.getByTestId('world').boundingBox();
  if (!box) throw new Error('Kein Canvas');
  await page.mouse.click(box.width * 0.4, box.height * 0.65);
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBeCloseTo(4, 1);
  const cardinal = await snapshot(page);
  await page.keyboard.down('s');
  await expect.poll(async () => (await snapshot(page)).z - cardinal.z, poll).toBeGreaterThan(0.1);
  const diagonal = await snapshot(page);
  expect(diagonal.speed).toBeLessThanOrEqual(4.01);
  expect(diagonal.x).toBeGreaterThan(cardinal.x);
  await page.keyboard.up('d'); await page.keyboard.up('s');
  await settle(page);
  const stopped = await snapshot(page);
  await page.waitForTimeout(220);
  expect((await snapshot(page)).x).toBeCloseTo(stopped.x, 5);
});

test('Menü und Einstellungen bewegen nicht; Escape, GUI und Position bleiben gespeichert', async ({ page }) => {
  await walkRight(page);
  await page.getByRole('button', { name: 'Statusdetails ausblenden' }).click();
  const initial = await snapshot(page);
  await page.getByTestId('menu-button').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await settings(page);
  await page.getByLabel('Grafikqualität').selectOption('high');
  await page.getByLabel('Grafikqualität').selectOption('low');
  for (const label of ['Kameraabstand', 'Berührungsempfindlichkeit', 'Lautstärke']) {
    await page.getByLabel(label, { exact: true }).focus();
    await page.getByLabel(label, { exact: true }).press('End');
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const changed = await snapshot(page);
  expect(changed.settings).toMatchObject({ quality: 'low', cameraDistance: 20, touchSensitivity: 2, volume: 1, statusCollapsed: true });
  expect(changed.x).toBe(initial.x); expect(changed.z).toBe(initial.z);
  await page.reload();
  await expect.poll(async () => (await snapshot(page)).settings.quality, poll).toBe('low');
  expect((await snapshot(page)).x).toBeCloseTo(initial.x, 5);
  expect((await snapshot(page)).settings.statusCollapsed).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Steuerung anzeigen', exact: true }).click();
  await expect(page.getByText('Mit der Tastatur gehen.')).toBeVisible();
  await page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('Interaktionsradius, E, Action-Button und automatische Rückkehr', async ({ page }) => {
  expect((await snapshot(page)).interaction).toBeNull();
  await expect(page.getByTestId('action-button')).toBeDisabled();
  await walkRight(page);
  await page.keyboard.down('w');
  await expect.poll(async () => (await snapshot(page)).interaction, poll).toBe('chest');
  await page.keyboard.up('w');
  await settle(page);
  await expect(page.getByTestId('action-button')).toBeEnabled();
  await page.keyboard.press('e');
  await expect.poll(async () => (await snapshot(page)).animation, poll).toBe('Action');
  await expect.poll(async () => (await snapshot(page)).animation, poll).toBe('Idle');
  const opened = await page.getByRole('status').textContent();
  expect(opened?.length).toBeGreaterThan(0);
  await page.getByTestId('action-button').click();
  await expect(page.getByRole('status')).not.toHaveText(opened!);
  await reset(page);
  expect((await snapshot(page)).x).toBe(0); expect((await snapshot(page)).z).toBe(2.5);
  expect((await snapshot(page)).settings.cameraDistance).toBe(12);
});

test('Fokusverlust, Sichtbarkeitswechsel und Touch-Abbruch räumen Eingaben auf', async ({ page, isMobile }) => {
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBeGreaterThan(0);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await settle(page); await page.keyboard.up('d');
  await page.keyboard.down('w');
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBeGreaterThan(0);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await settle(page); await page.keyboard.up('w');
  const box = await page.getByTestId('world').boundingBox();
  if (!box) throw new Error('Kein Canvas');
  const x = box.width * 0.3, y = box.height * 0.65;
  const cdp = isMobile ? await page.context().newCDPSession(page) : null;
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  else { await page.mouse.move(x, y); await page.mouse.down(); }
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBeGreaterThan(0);
  if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  else { await page.getByTestId('world').dispatchEvent('pointercancel', { pointerId: 1, isPrimary: true, pointerType: 'mouse' }); await page.mouse.up(); }
  await settle(page);
  const stopped = await snapshot(page);
  await page.waitForTimeout(260);
  expect((await snapshot(page)).x).toBeCloseTo(stopped.x, 5);
  await cdp?.detach();
});

test('kleines Hochformat und Querformat mit großer GUI', async ({ page }) => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }]) {
    await page.setViewportSize(viewport);
    await page.getByTestId('menu-button').click();
    await settings(page);
    const scale = page.getByLabel('Oberflächengröße');
    await scale.focus(); await scale.press('End');
    await expect.poll(async () => (await snapshot(page)).settings.guiScale, poll).toBe(1.25);
    await page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }).click();
    for (const selector of ['menu-button', 'action-button']) {
      const button = await page.getByTestId(selector).boundingBox();
      expect(button!.width).toBeGreaterThanOrEqual(44); expect(button!.height).toBeGreaterThanOrEqual(44);
      expect(button!.x).toBeGreaterThanOrEqual(0); expect(button!.y).toBeGreaterThanOrEqual(0);
      expect(button!.x + button!.width).toBeLessThanOrEqual(viewport.width);
      expect(button!.y + button!.height).toBeLessThanOrEqual(viewport.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
