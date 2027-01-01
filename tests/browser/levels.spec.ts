import { test, expect, type Locator, type Page } from '@playwright/test';
import { snapshot } from '../helpers/gamePage';

const clearing = { id: 'clearing', name: 'Die Lichtung', spawn: { x: 0, z: 2.5 } } as const;
const garden = { id: 'flower-garden', name: 'Blumengarten', spawn: { x: 0, z: 7.2 } } as const;
const poll = { intervals: [25, 50, 100], timeout: 5000 };
type Level = typeof clearing | typeof garden;

function menuButton(page: Page) {
  return page.getByRole('button', { name: 'Spielmenü öffnen', exact: true });
}
function levelToggle(dialog: Locator) {
  return dialog.getByRole('button', { name: 'Level auswählen', exact: true });
}
function levelOption(dialog: Locator, level: Level) {
  return dialog.getByRole('button', { name: level.name, exact: true });
}
async function revealLevels(dialog: Locator) {
  const toggle = levelToggle(dialog);
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
}
async function selectLevel(page: Page, level: Level) {
  await menuButton(page).click();
  const dialog = page.getByRole('dialog');
  await revealLevels(dialog);
  await levelOption(dialog, level).click();
  await expect(dialog).not.toBeVisible();
}
async function expectLevel(page: Page, level: Level, position: { x: number; z: number } = level.spawn) {
  await expect(page.getByRole('heading', { level: 1, name: level.name, exact: true })).toBeVisible();
  const state = await snapshot(page);
  expect(state.level).toBe(level.id);
  expect(state.x).toBeCloseTo(position.x, 5);
  expect(state.z).toBeCloseTo(position.z, 5);
  if (level.id === 'flower-garden') {
    await expect(page.locator('.interaction-description')).toHaveText('Keine Entdeckung in der Nähe.');
  }
  return state;
}
async function walk(page: Page, key: 'd' | 's', axis: 'x' | 'z', past: number) {
  await page.keyboard.down(key);
  try {
    await expect.poll(async () => (await snapshot(page))[axis], poll).toBeGreaterThan(past);
  } finally {
    await page.keyboard.up(key);
  }
  await expect.poll(async () => (await snapshot(page)).speed, poll).toBe(0);
  return snapshot(page);
}

test('Levelwahl: Tastatur pausiert und stellt den Fokus nach der Auswahl wieder her', async ({ page }) => {
  await page.goto('/');
  await expectLevel(page, clearing);
  const opener = menuButton(page);
  const dialog = page.getByRole('dialog');
  const toggle = levelToggle(dialog);
  const options = dialog.getByRole('region', { name: 'Level auswählen', exact: true });

  await page.keyboard.press('Tab');
  await expect(opener).toBeFocused();
  await page.keyboard.down('d');
  try {
    await expect.poll(async () => (await snapshot(page)).x, poll).toBeGreaterThan(0.3);
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
  } finally {
    await page.keyboard.up('d');
  }
  const paused = await snapshot(page);
  expect(paused).toMatchObject({ menuOpen: true, speed: 0 });
  await expect(dialog.getByRole('button', { name: 'Spiel fortsetzen', exact: true })).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(options).toBeHidden();

  await page.keyboard.down('d');
  try {
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(options).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-controls', (await options.getAttribute('id'))!);
    await expect(levelOption(dialog, clearing)).toHaveAttribute('aria-current', 'true');
    await expect(levelOption(dialog, garden)).not.toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Tab');
    await expect(levelOption(dialog, clearing)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(levelOption(dialog, garden)).toBeFocused();
    expect(await snapshot(page)).toMatchObject({ menuOpen: true, x: paused.x, z: paused.z, speed: 0 });
  } finally {
    await page.keyboard.up('d');
  }

  await page.keyboard.press('Enter');
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  expect((await expectLevel(page, garden)).menuOpen).toBe(false);

  await page.keyboard.press('Enter');
  await revealLevels(dialog);
  await expect(levelOption(dialog, garden)).toHaveAttribute('aria-current', 'true');
  await expect(levelOption(dialog, clearing)).not.toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
});

test('Levelwahl: eigene Positionen und gemeinsame Einstellungen über Wechsel und Neuladen', async ({ page }) => {
  await page.goto('/');
  await expectLevel(page, clearing);
  await menuButton(page).click();
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).click();
  await page.getByLabel('Grafikqualität').selectOption('low');
  await page.getByRole('slider', { name: 'Oberflächengröße', exact: true }).press('End');
  await page.getByRole('button', { name: 'Spiel fortsetzen', exact: true }).click();

  const firstPosition = await walk(page, 'd', 'x', 1.2);
  const { settings } = firstPosition;
  expect(settings).toMatchObject({ quality: 'low', guiScale: 1.25 });
  await selectLevel(page, garden);
  expect((await expectLevel(page, garden)).settings).toEqual(settings);
  const secondPosition = await walk(page, 's', 'z', 5.6);

  await page.reload();
  expect((await expectLevel(page, garden, secondPosition)).settings).toEqual(settings);
  await selectLevel(page, clearing);
  expect((await expectLevel(page, clearing, firstPosition)).settings).toEqual(settings);
  await selectLevel(page, garden);
  expect((await expectLevel(page, garden, secondPosition)).settings).toEqual(settings);

  await menuButton(page).click();
  await page.getByRole('button', { name: 'Spiel zurücksetzen', exact: true }).click();
  expect((await expectLevel(page, clearing)).settings).toMatchObject({ quality: 'medium', guiScale: 1 });
  await selectLevel(page, garden);
  await expectLevel(page, garden);
});

test('Levelwahl: gespeicherte Position im Haus fällt auf den Startpunkt zurück', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('amelie-lichtung-v1', JSON.stringify({
    version: 2,
    level: 'flower-garden',
    positions: { clearing: { x: 1, z: 2 }, 'flower-garden': { x: 0, z: 0.3 } },
  })));
  await page.goto('/');
  await expectLevel(page, garden);
  await selectLevel(page, clearing);
  await expectLevel(page, clearing, { x: 1, z: 2 });
});

for (const viewport of [{ width: 320, height: 568 }, { width: 568, height: 320 }]) {
  test(`Levelwahl: bedienbar bei ${viewport.width}×${viewport.height} ohne horizontalen Überlauf`, async ({ page, isMobile }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await menuButton(page).click();
    const dialog = page.getByRole('dialog');
    const settings = dialog.getByRole('button', { name: 'Einstellungen', exact: true });
    await settings.click();
    await dialog.getByRole('slider', { name: 'Oberflächengröße', exact: true }).press('End');
    expect((await snapshot(page)).settings.guiScale).toBe(1.25);
    await settings.click();
    await revealLevels(dialog);
    for (const button of [levelToggle(dialog), levelOption(dialog, clearing), levelOption(dialog, garden)]) {
      await button.scrollIntoViewIfNeeded();
      const target = await button.evaluate(element => {
        const { width, height, left, right } = element.getBoundingClientRect();
        return { width, height, left, right, fontSize: parseFloat(getComputedStyle(element).fontSize), fits: element.scrollWidth <= element.clientWidth };
      });
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.left).toBeGreaterThanOrEqual(0);
      expect(target.right).toBeLessThanOrEqual(viewport.width);
      expect(target.fontSize).toBeGreaterThanOrEqual(22);
      expect(target.fits).toBe(true);
    }
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    const option = levelOption(dialog, garden);
    if (isMobile) await option.tap(); else await option.click();
    await expect(dialog).not.toBeVisible();
    await expectLevel(page, garden);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
