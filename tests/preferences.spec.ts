import { test, expect } from '@playwright/test';

// Both tests start from the saved shopper session written by global-setup.ts.
test.use({ storageState: '.auth/shopper.json' });

test('dark mode is remembered after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product')).toHaveCount(8);
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await page.reload();
  await expect(page.getByTestId('product')).toHaveCount(8);
  await expect(page.locator('body')).toHaveClass(/dark/);
  // Keep the saved session up to date for the tests that reuse it.
  await page.context().storageState({ path: '.auth/shopper.json' });
});

test('new visitors get the light theme', async ({ page }) => {
  // FLAKY (demo): test-order / shared storage state. The test above re-saves the shared session file, so its
  // localStorage (theme=dark) leaks into every test whose browser context is created after that save. With two
  // parallel workers, whether this test starts before or after it changes from run to run.
  // Fix: never write to a shared storageState file from a test; give this test a fresh context with
  // test.use({ storageState: { cookies: [], origins: [] } }), or save per-test state to a unique path.
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Dark mode' })).toBeVisible();
  await expect(page.locator('body')).not.toHaveClass(/dark/);
});
