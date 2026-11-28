import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product')).toHaveCount(8);
});

test('home page lists every product', async ({ page }) => {
  await expect(page.getByTestId('result-count')).toHaveText('8 products');
});

test('prices are formatted as US dollars', async ({ page }) => {
  await expect(page.getByTestId('product').filter({ hasText: 'Coffee Beans 1kg' })).toContainText('$24.50');
});

test('search with no match shows zero products', async ({ page }) => {
  await page.getByLabel('Search products').fill('espresso machine');
  await expect(page.getByTestId('result-count')).toHaveText('0 products');
  await expect(page.getByTestId('product')).toHaveCount(0);
});

test('clearing the search brings every product back', async ({ page }) => {
  await page.getByLabel('Search products').fill('tea');
  await expect(page.getByTestId('product')).toHaveCount(1);
  await page.getByLabel('Search products').fill('');
  await expect(page.getByTestId('product')).toHaveCount(8);
});
