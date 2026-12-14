import { test } from '@playwright/test';
import type { Page } from '@playwright/test';

// TEMPORARY (PLAN 228 debug): prints phone-size screenshots into the failure message.
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

async function shot(page: Page, name: string, out: string[]) {
  const buf = await page.screenshot({ type: 'jpeg', quality: 35 });
  out.push(`${name}=${buf.toString('base64')}`);
}
const press = async (page: Page, name: RegExp) => {
  const b = page.getByRole('button', { name });
  if (await b.count()) await b.first().dispatchEvent('click');
  await page.waitForTimeout(1000);
};

test('phone shots', async ({ page }) => {
  test.setTimeout(180_000);
  const out: string[] = [];
  try {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await shot(page, 'title', out);
    await page.setViewportSize({ width: 667, height: 375 }); await page.waitForTimeout(500); await shot(page, 'title667', out); await page.setViewportSize({ width: 844, height: 390 });
    await press(page, /START NEW GAME/i);
    await shot(page, 'book', out);
    await press(page, /Enter Book 1/i);
    await shot(page, 'worldmap', out);
    await press(page, /Deploy to Battle/i);
    await page.waitForTimeout(800);
    await shot(page, 'afterdeploy', out);
    await press(page, /Start Battle/i);
    await page.waitForTimeout(1000);
    await shot(page, 'battle', out);
    await page.getByRole('button', { name: 'Settings', exact: true }).dispatchEvent('click');
    await page.waitForTimeout(600);
    await shot(page, 'settings', out);
    await press(page, /Manage Saves/i);
    await shot(page, 'files', out);
  } finally {
    throw new Error(`SHOTS|${out.join('|')}|END`);
  }
});
