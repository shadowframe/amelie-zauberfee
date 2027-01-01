import { test, expect } from '@playwright/test';
import { snapshot } from '../helpers/gamePage';

test('Springen per GUI und Leertaste, im Menü pausiert', async ({ page }) => {
  await page.goto('/');
  const jump = page.getByRole('button', { name: 'Springen' });
  await expect(jump).toBeVisible();
  await expect(page.getByText('Tippen: gehen')).toHaveCount(0);
  await jump.click();
  await expect.poll(async () => (await snapshot(page)).jumpHeight).toBeGreaterThan(0);
  await expect.poll(async () => (await snapshot(page)).jumpHeight).toBe(0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snapshot(page)).jumpHeight).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Spielmenü öffnen' }).click();
  expect((await snapshot(page)).jumpHeight).toBe(0);
});
