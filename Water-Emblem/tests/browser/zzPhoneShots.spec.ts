import { test } from '@playwright/test';
import type { Page } from '@playwright/test';

// TEMPORARY (PLAN 228 debug): prints phone-size screenshots into the failure message.
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

async function shot(page: Page, name: string, out: string[]) {
  const buf = await page.screenshot({ type: 'jpeg', quality: 40 });
  out.push(`${name}=${buf.toString('base64')}`);
}

test('phone shots A', async ({ page }) => {
  test.setTimeout(120_000);
  const out: string[] = [];
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await shot(page, 'title', out);
  await page.getByRole('button', { name: /START NEW GAME/i }).click({ force: true });
  await page.waitForTimeout(800);
  await shot(page, 'book', out);
  await page.getByRole('button', { name: /Enter Book 1/i }).click({ force: true });
  await page.waitForTimeout(1200);
  await shot(page, 'worldmap', out);
  throw new Error(`SHOTS|${out.join('|')}|END`);
});

test('phone shots B', async ({ page }) => {
  test.setTimeout(120_000);
  const out: string[] = [];
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /CONTINENT OF ARCHANEA/i }).click({ force: true });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /Deploy to Battle/i }).click({ force: true });
  await page.waitForTimeout(1500);
  await shot(page, 'afterdeploy', out);
  const start = page.getByRole('button', { name: /Start Battle/i });
  if (await start.count()) { await start.first().click({ force: true }); await page.waitForTimeout(1500); }
  await shot(page, 'battle', out);
  await page.getByRole('button', { name: 'Settings', exact: true }).dispatchEvent('click');
  await page.waitForTimeout(600);
  await shot(page, 'settings', out);
  throw new Error(`SHOTS|${out.join('|')}|END`);
});

test('phone shots C', async ({ page }) => {
  test.setTimeout(120_000);
  const out: string[] = [];
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /FILE SELECT/i }).click({ force: true });
  await page.waitForTimeout(800);
  await shot(page, 'files', out);
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await shot(page, 'title667', out);
  throw new Error(`SHOTS|${out.join('|')}|END`);
});
