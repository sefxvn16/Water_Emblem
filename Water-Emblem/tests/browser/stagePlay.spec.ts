import { expect, test } from '@playwright/test';

// PLAN item 181: the editor's Play button opens the stage in the game, past the title screen.
test('Play in the stage editor opens the sample stage in the game', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?editor');
  await expect(page.getByRole('status')).toContainText('Hợp lệ');
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Chơi thử' }).click();
  const game = await popupPromise;
  await game.waitForLoadState('domcontentloaded');
  await expect.poll(async () => game.evaluate(() => (window as unknown as { __WATER_EMBLEM_STATE__?: { currentChapterId?: string } }).__WATER_EMBLEM_STATE__?.currentChapterId), { timeout: 30_000 })
    .toBe('sample_ben_do');
  await expect(game.getByText('Hạ đầu lĩnh Hắc Ngư bên kia sông').first()).toBeVisible();
  await expect(game.getByRole('button', { name: /START NEW GAME/i })).toHaveCount(0);
});

test('Play without a saved stage explains what to do', async ({ page }) => {
  await page.goto('/?editor');
  await page.evaluate(() => window.localStorage.removeItem('water-emblem:play-stage'));
  await page.goto('/?play-stage');
  await expect(page.getByRole('alert')).toContainText('Không tìm thấy màn để chơi thử');
});

test('the title screen links to the stage editor', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /TRÌNH SỬA MÀN/ }).click();
  await expect(page.getByRole('heading', { name: 'Trình sửa màn chơi' })).toBeVisible();
});
