import { expect, test } from '@playwright/test';
import { closeSettings, dismissRewardPopup } from './settingsMenu';

// PLAN item 183: the content admin page renames things without code, and the game shows the new name.
// PLAN item 236 (owner 2026-12-14): the title screen has no link to it; the page opens at /?admin.
test('the content admin page opens by its address, not from the title screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: /QUẢN TRỊ NỘI DUNG/ })).toHaveCount(0);
  await page.goto('/?admin');
  await expect(page.getByRole('heading', { name: 'Quản trị nội dung' })).toBeVisible();
});

test('a character renamed in the admin page shows under the new name in battle', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?admin');
  await page.evaluate(() => window.localStorage.removeItem('water-emblem:content-pack'));
  await page.reload();
  await page.getByLabel('Tên: caeda', { exact: true }).fill('Hoa Biển');
  await expect(page.getByRole('status')).toContainText('1 thay đổi');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu 1 thay đổi');

  await page.goto('/');
  const resumeBtn = page.getByRole('button', { name: /RESUME BATTLE/i });
  if (await resumeBtn.isVisible()) await resumeBtn.click();
  const startBtn = page.getByRole('button', { name: /(?:Start Battle|Vào trận đánh)/i });
  if (await startBtn.isVisible()) await startBtn.click();
  await closeSettings(page);
  await expect(page.getByTestId('tile-0-0')).toBeVisible({ timeout: 15000 });
  await dismissRewardPopup(page);
  await page.getByTestId('tile-25-5').dispatchEvent('click');
  await page.getByTestId('tile-26-5').dispatchEvent('click');
  await expect(page.getByText(/(?:Actions|Lựa chọn hành động) \(Hoa Biển\)/i)).toBeVisible();
  await page.evaluate(() => window.localStorage.removeItem('water-emblem:content-pack'));
});

test('an empty name blocks saving, and a wrong file is refused', async ({ page }) => {
  await page.goto('/?admin');
  await page.getByRole('tab', { name: 'Lớp (class)' }).click();
  await page.getByLabel('Tên: lord', { exact: true }).fill('');
  await expect(page.getByRole('status')).toContainText('lỗi');
  await expect(page.getByRole('button', { name: 'Lưu', exact: true })).toBeDisabled();
  await page.getByLabel('Nhập file gói nội dung').setInputFiles({
    name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"other","version":1}'),
  });
  await expect(page.getByRole('status')).toContainText('Không nhập được file');
});
