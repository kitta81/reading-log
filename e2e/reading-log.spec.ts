import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // 書誌 API へは実通信させず、既定では候補なしにしておく（候補を使うテストは個別に上書きする）
  await page.route('https://www.googleapis.com/books/v1/volumes**', (route) =>
    route.fulfill({ json: { items: [] } }),
  );
  await page.route('https://api.openbd.jp/v1/get**', (route) => route.fulfill({ json: [] }));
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
  await page.getByRole('radiogroup', { name: '状態で絞り込み' }).getByText('読書中').click();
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

test('タイトル入力で候補が表示され、選ぶと表紙付きで登録される', async ({ page }) => {
  await page.route('https://www.googleapis.com/books/v1/volumes**', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 'vol-1',
            volumeInfo: {
              title: '候補の本',
              authors: ['候補の著者'],
              publishedDate: '2020-05-01',
              industryIdentifiers: [{ type: 'ISBN_13', identifier: '9784101010016' }],
              imageLinks: { thumbnail: 'http://books.google.com/thumb.jpg' },
            },
          },
        ],
      },
    }),
  );
  await page.route('https://api.openbd.jp/v1/get**', (route) =>
    route.fulfill({
      json: [
        { summary: { isbn: '9784101010016', cover: 'https://cover.openbd.jp/9784101010016.jpg' } },
      ],
    }),
  );
  // 表紙画像そのものは 1x1 の透明画像で代用する（デコード可能な完全な GIF にすること。
  // 途中で切れた GIF は読み込みエラーになり、表紙がプレースホルダへフォールバックする）
  await page.route('https://cover.openbd.jp/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64'),
    }),
  );

  await page.getByLabel('タイトル').fill('候補の本');
  const candidate = page.getByRole('button', { name: /候補の著者/ });
  await expect(candidate).toBeVisible();
  await candidate.click();
  await expect(page.getByLabel('著者')).toHaveValue('候補の著者');

  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.getByAltText('候補の本 の表紙')).toBeVisible();
});
