import { expect, test } from '@playwright/test';
import { closeSettings, openSettings } from './settingsMenu';

// PLAN item 212: tile coordinates are a debug aid, hidden in play.
test('tile coordinates are hidden on the battle board', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const resumeBtn = page.getByRole('button', { name: /RESUME BATTLE/i });
  if (await resumeBtn.isVisible()) await resumeBtn.click();
  await page.getByRole('button', { name: /(?:Start Battle|Vào trận đánh)/i }).click();
  await openSettings(page);
  await page.getByRole('button', { name: /2D Grid/ }).click();
  await closeSettings(page);

  const label = page.getByText('20,5', { exact: true });
  await expect(label).toHaveCSS('opacity', '0');
  await expect(page.getByText('0,0', { exact: true })).toHaveCSS('opacity', '0');
  const shot = await page.getByTestId('tile-20-5').evaluate((el) => (el.closest('[data-testid]')?.parentElement as HTMLElement).getBoundingClientRect().toJSON());
  const buf = await page.screenshot({ type: 'jpeg', quality: 55, clip: { x: Math.max(0, shot.x), y: Math.max(0, shot.y), width: 900, height: 520 } });
  console.log('SHOT_BEGIN' + buf.toString('base64') + 'SHOT_END');
  const buf2 = await page.screenshot({ type: 'jpeg', quality: 55 });
  console.log('FULL_BEGIN' + buf2.toString('base64') + 'FULL_END');
});
