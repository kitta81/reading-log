import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('本を追加できる', async ({ page }) => {
  await page.getByLabel('タイトル').fill('E2Eの本');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByText('E2Eの本')).toBeVisible();
  await expect(page.getByText('全 1 冊')).toBeVisible();
});

test('状態フィルタで絞り込める', async ({ page }) => {
  await page.getByLabel('タイトル').fill('読みたい本');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await page.getByLabel('タイトル').fill('読む本');
  await page.getByRole('button', { name: /詳細設定/ }).click();
  await page.getByLabel('状態', { exact: true }).selectOption('reading');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await page
    .getByRole('radiogroup', { name: '状態で絞り込み' })
    .getByText('読書中')
    .click();
  await expect(page.getByText('読む本')).toBeVisible();
  await expect(page.getByText('読みたい本')).toBeHidden();
});

test('再読み込みしても本が残る', async ({ page }) => {
  await page.getByLabel('タイトル').fill('残る本');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByText('残る本')).toBeVisible();
  await page.reload();
  await expect(page.getByText('残る本')).toBeVisible();
});
