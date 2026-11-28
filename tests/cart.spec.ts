import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product')).toHaveCount(8);
});

test('adding a product updates the cart badge', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Ceramic Mug to cart' }).click();
  await page.getByRole('button', { name: 'Add Tea Sampler to cart' }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('2');
});

test('cart drawer lists items and the total', async ({ page }) => {
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith('/api/cart') && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Add Pour-over Kettle to cart' }).click(),
  ]);
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
  await expect(page.getByTestId('cart-item')).toHaveText(['Pour-over Kettle — $49.00']);
  await expect(page.getByTestId('cart-total')).toHaveText('$49.00');
});

test('closing the cart hides the drawer', async ({ page }) => {
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
  await expect(page.getByTestId('cart-drawer')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('cart-drawer')).toBeHidden();
});

test('cart drawer slides fully into view', async ({ page }) => {
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
  // FLAKY (demo): asserting before the CSS slide-in transition finishes.
  // The drawer opens after the cart loads (20–200 ms) and then slides for 150 ms; the 250 ms sleep often lands mid-slide.
  // Fix: wait for the end state with a web-first assertion: await expect(drawer).toBeInViewport({ ratio: 1 });
  // (or set `reducedMotion: 'reduce'` and disable transitions in tests).
  await page.waitForTimeout(250);
  const box = await page.getByTestId('cart-drawer').boundingBox();
  expect(box!.x).toBe(page.viewportSize()!.width - 340);
});

test('cart survives a page reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Coffee Beans 1kg to cart' }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('1'); // the badge is optimistic: the POST may still be in flight
  // FLAKY (demo): network-response race. The fake API answers POST /api/cart with random latency (about 1 in 4 takes 0.6–1.2 s);
  // reloading before the response arrives loses the item.
  // Fix: wait for the response before reloading:
  //   await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/cart') && r.request().method() === 'POST'), addButton.click()]);
  await page.reload();
  await expect(page.getByTestId('cart-count')).toHaveText('1');
});
