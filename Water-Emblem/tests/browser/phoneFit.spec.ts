import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { closeSettings } from './settingsMenu';

// PLAN 228: the pre-battle screens must fit and stay usable on a landscape phone.
// Normal clicks (no dispatchEvent) so Playwright fails if a button is out of reach.

const SIZES = [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
];

async function noSideScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(1);
}

for (const size of SIZES) {
  test.describe(`phone ${size.width}x${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true });

    test('title, book select and world map are usable', async ({ page }) => {
      await page.goto('/');
      await page.waitForLoadState('networkidle');
      await noSideScroll(page);

      await page.getByRole('button', { name: /START NEW GAME/i }).first().click();
      const enter = page.getByRole('button', { name: /Enter Book 1/i }).first();
      await expect(enter).toBeVisible();
      await noSideScroll(page);
      await enter.click();

      const deploy = page.getByRole('button', { name: /Deploy to Battle/i }).first();
      await expect(deploy).toBeVisible();
      await noSideScroll(page);
      await deploy.click();
    });
  });
}

// Owner 2026-12-14: a finger tap on a unit must select that unit's own tile,
// and the HUD sits bottom-right with Settings rightmost.
test.describe('phone battle taps', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test('a tap on Jagen selects Jagen, HUD is bottom-right', async ({ page }) => {
    await page.goto('/');
    const resume = page.getByRole('button', { name: /RESUME BATTLE/i });
    if (await resume.isVisible()) await resume.click();
    const start = page.getByRole('button', { name: /(?:Start Battle|Vào trận đánh)/i });
    if (await start.isVisible()) await start.click();
    await closeSettings(page);
    await expect(page.getByTestId('tile-0-0')).toBeVisible({ timeout: 15000 });

    const gear = await page.getByRole('button', { name: 'Settings', exact: true }).boundingBox();
    expect(gear!.y + gear!.height).toBeGreaterThan(390 - 60);
    expect(gear!.x + gear!.width).toBeGreaterThan(844 - 60);

    const tile = page.getByTestId('tile-23-4');
    await tile.scrollIntoViewIfNeeded();
    const box = await tile.boundingBox();
    await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2);
    const mount = page.getByTestId('action-mount');
    await expect(mount).toBeVisible();
    await expect(mount).toHaveAccessibleName('Dismount');
    const mountBox = await mount.boundingBox();
    // Every other HUD button sits left of the gear, on the same row.
    expect(mountBox!.x + mountBox!.width).toBeLessThanOrEqual(gear!.x);
    expect(Math.abs(mountBox!.y - gear!.y)).toBeLessThan(4);
    const card = await page.getByTestId('hover-banner').boundingBox();
    expect(card!.width).toBeLessThanOrEqual(240);
  });
});
