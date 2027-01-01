import type { Page } from '@playwright/test';

export async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__game !== undefined, undefined, { timeout: 5000 });
}

/** A navigation can finish before GLB loading and Game construction do. */
export async function snapshot(page: Page) {
  await waitForGame(page);
  return page.evaluate(() => {
    if (!window.__game) throw new Error('Spiel wurde während der Zustandsabfrage beendet.');
    return window.__game.snapshot();
  });
}
