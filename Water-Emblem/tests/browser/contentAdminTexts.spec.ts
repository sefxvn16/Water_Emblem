import { expect, test } from '@playwright/test';

// PLAN item 183: words written into screens and the sound list can be changed on the admin page.
test('a screen text changed in the admin page shows on the title screen', async ({ page }) => {
  await page.goto('/?admin');
  await page.evaluate(() => window.localStorage.removeItem('water-emblem:content-pack'));
  await page.reload();
  await page.getByRole('tab', { name: 'Chữ trên màn hình' }).click();
  await page.getByLabel('Chữ: title_subtitle', { exact: true }).fill('Trò chơi chiến thuật tự làm');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu 1 thay đổi');

  await page.goto('/');
  await expect(page.getByText('Trò chơi chiến thuật tự làm')).toBeVisible();
  await expect(page.getByText(/Tribute to Fire Emblem/)).toHaveCount(0);
  await page.evaluate(() => window.localStorage.removeItem('water-emblem:content-pack'));
});

test('the sound tab lists every track and refuses a web address', async ({ page }) => {
  await page.goto('/?admin');
  await page.getByRole('tab', { name: 'Nhạc & âm thanh' }).click();
  await expect(page.getByText('Nhạc: giao chiến')).toBeVisible();
  await page.getByLabel('Tệp âm thanh: bgm/battle', { exact: true }).fill('https://example.com/a.mp3');
  await expect(page.getByRole('status')).toContainText('lỗi');
  await expect(page.getByRole('button', { name: 'Lưu', exact: true })).toBeDisabled();
});
