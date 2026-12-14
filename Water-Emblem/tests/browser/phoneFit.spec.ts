import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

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
