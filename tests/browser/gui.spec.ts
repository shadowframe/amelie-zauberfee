import { test, expect, type Locator, type Page } from '@playwright/test';

async function snapshot(page: Page) {
  return page.evaluate(() => {
    if (!window.__game) throw new Error('Spiel nicht bereit');
    return window.__game.snapshot();
  });
}
async function minimumSize(locator: Locator, minimum: number): Promise<void> {
  expect(await locator.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(minimum);
}
async function inViewport(locator: Locator, width: number, height: number): Promise<void> {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44); expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width + 0.1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height + 0.1);
}
async function checkContrast(locator: Locator): Promise<void> {
  const colors = await locator.evaluate(element => {
    const style = getComputedStyle(element);
    return { fg: style.color, bg: style.backgroundColor };
  });
  const luminance = (color: string): number => {
    const rgb = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(value => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return rgb[0]! * 0.2126 + rgb[1]! * 0.7152 + rgb[2]! * 0.0722;
  };
  const fg = luminance(colors.fg), bg = luminance(colors.bg);
  expect((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)).toBeGreaterThanOrEqual(4.5);
}

for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 1365, height: 900 }]) {
  test('lesbare Pixel-GUI bei ' + viewport.width + '×' + viewport.height + ' und 85–125 % Größe', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(viewport); await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('600 24px "Pixelify Sans"', 'Menü Größe'))).toBe(true);
    for (const scale of [0.85, 1, 1.25]) {
      await page.getByTestId('menu-button').click();
      const toggle = page.getByRole('button', { name: 'Einstellungen', exact: true });
      if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
      const slider = page.getByLabel('Oberflächengröße');
      await slider.focus(); await slider.press(scale === 1.25 ? 'End' : 'Home');
      if (scale === 1) for (let i = 0; i < 3; i++) await slider.press('ArrowRight');
      await expect.poll(async () => (await snapshot(page)).settings.guiScale).toBe(scale);
      for (const label of await page.locator('.setting-field label').all()) await minimumSize(label, 18);
      await minimumSize(page.locator('.setting-note'), 16);
      await minimumSize(page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }), 22);
      await checkContrast(page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }));
      expect(await page.getByRole('dialog').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      await page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }).click();
      for (const id of ['menu-button', 'action-button']) {
        await inViewport(page.getByTestId(id), viewport.width, viewport.height);
        await minimumSize(page.getByTestId(id), 22);
        await checkContrast(page.getByTestId(id));
      }
      await minimumSize(page.locator('.status-state'), 16);
      await minimumSize(page.locator('.status-details'), 16);
      const heading = page.locator('.interaction-name');
      const wrappedWords = await heading.evaluate(element => {
        const text = element.firstChild;
        if (!(text instanceof Text)) throw new Error('Überschrift ohne Text');
        const range = document.createRange();
        return Array.from(text.data.matchAll(/\S+/g), word => {
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          return range.getClientRects().length;
        });
      });
      // Wrapping between words is fine; splitting a word across lines is not.
      expect(wrappedWords.every(lines => lines === 1)).toBe(true);
      expect(await heading.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      const overlap = await page.evaluate(() => {
        const header = document.querySelector('.hud-header')!.getBoundingClientRect();
        const status = document.querySelector('.status-card')!.getBoundingClientRect();
        return header.left < status.right && header.right > status.left && header.top < status.bottom && header.bottom > status.top;
      });
      expect(overlap).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

test('alte Figurenauswahl verliert weder Position noch GUI-Einstellungen', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('amelie-lichtung-v1', JSON.stringify({
    version: 1, position: { x: 1, z: 2 }, settings: { character: 'dress', guiScale: 1.25, statusCollapsed: true },
  })));
  await page.goto('/');
  await expect.poll(async () => (await snapshot(page)).x).toBe(1);
  expect((await snapshot(page)).z).toBe(2);
  expect((await snapshot(page)).settings.guiScale).toBe(1.25);
  await expect(page.getByRole('button', { name: 'Statusdetails anzeigen' })).toBeVisible();
  await page.getByTestId('menu-button').click();
  await expect(page.getByRole('button', { name: /Figurenstudio/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }).click();
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).animation, { intervals: [25, 50, 100] }).toBe('Walk');
  await page.keyboard.up('d');
  await expect.poll(async () => (await snapshot(page)).speed).toBe(0);
});
