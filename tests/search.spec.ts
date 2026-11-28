import { test, expect } from '@playwright/test';

test('search narrows the list to matching products', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product')).toHaveCount(8);

  await page.getByLabel('Search products').fill('mug');
  // FLAKY (demo): fixed waitForTimeout racing a UI update that takes variable time.
  // Results appear after a 200 ms debounce plus 150–650 ms of API latency; 750 ms is usually, not always, enough.
  // Fix: drop the sleep and use a web-first assertion: await expect(page.getByTestId('product')).toHaveCount(2);
  await page.waitForTimeout(750);
  expect(await page.getByTestId('product').count()).toBe(2);
});
