import { expect, test } from '@playwright/test';

test.describe('CommerceCast smoke & consent flows', () => {
  test('public routes render without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    for (const route of ['/', '/login', '/signup', '/privacy', '/terms', '/cookies', '/guide']) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test('cookie consent persists essential-only choice in cc_consent cookie', async ({ page }) => {
    await page.goto('/');
    const banner = page.getByRole('complementary', { name: 'Cookie consent' });
    await expect(banner).toBeVisible();

    await banner.getByRole('button', { name: 'Essential Only' }).click();
    await expect(banner).toBeHidden();

    const cookies = await page.context().cookies();
    const consentCookie = cookies.find((c) => c.name === 'cc_consent');
    expect(consentCookie).toBeDefined();
    expect(decodeURIComponent(consentCookie!.value)).toContain('"analytics":false');
  });

  test('unauthenticated /dashboard redirects to /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
