import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product')).toHaveCount(8);
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/cart') && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Add Hand Grinder to cart' }).click(),
  ]);
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
});

test('checkout empties the cart', async ({ page }) => {
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('0', { timeout: 10_000 });
});

test('checkout shows the order confirmation', async ({ page }) => {
  await page.getByRole('button', { name: 'Checkout' }).click();
  // FLAKY (demo): CI-only slowness timeout. 1.5 s was tuned on a fast laptop, where API latency (0.2–0.9 s)
  // plus the CPU-bound receipt step always fits. On shared 4-vCPU CI runners running two browsers at once,
  // the receipt step is several times slower and the total sometimes passes 1.5 s.
  // Fix: don't hand-tune timeouts per machine; use the default expect timeout (or set it per environment in the config).
  await expect(page.getByTestId('order-confirmation')).toBeVisible({ timeout: 1500 });
  await expect(page.getByTestId('order-confirmation')).toContainText('confirmed');
});
