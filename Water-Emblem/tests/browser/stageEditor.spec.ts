import { expect, test } from '@playwright/test';

// PLAN item 180: the stage editor opens at /?editor, edits keep the live check, and Save gives a .stage.json file.
test('stage editor paints, places a unit, keeps the check and saves a stage file', async ({ page }) => {
  await page.goto('/?editor');
  await expect(page.getByRole('heading', { name: 'Trình sửa màn chơi' })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Hợp lệ');

  await page.getByLabel('Địa hình').selectOption('forest');
  await page.getByRole('button', { name: /^Ô 0,6: plains/ }).click();
  await expect(page.getByRole('button', { name: /^Ô 0,6: forest/ })).toBeVisible();

  await page.getByRole('button', { name: 'Đặt quân' }).click();
  await page.getByRole('button', { name: /^Ô 1,6: plains/ }).click();
  await expect(page.getByRole('button', { name: /^Ô 1,6: plains, quân thuy_khau_4/ })).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Hợp lệ');

  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.getByRole('button', { name: /^Ô 1,6: plains$/ })).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Lưu file' }).click();
  expect((await download).suggestedFilename()).toBe('sample_ben_do.stage.json');
});
