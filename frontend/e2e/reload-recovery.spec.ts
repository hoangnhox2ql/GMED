import { test, expect } from '@playwright/test';
import { login } from './helpers';

/**
 * The access token lives in memory only, so a hard browser reload wipes it.
 * The AuthRehydrateGate must silently re-obtain a token from the httpOnly
 * refresh cookie and keep the user authenticated — without bouncing to login
 * and without ever persisting the token to localStorage.
 */
test.describe('in-memory token recovery on reload', () => {
    const userMenuButton = 'button.layout-topbar-button:has(i.pi-user)';

    test('a hard reload silently re-obtains the access token from the httpOnly cookie', async ({
        page,
    }) => {
        await login(page);
        await page.goto('/users');
        await expect(
            page.locator(userMenuButton),
            'authenticated layout should be mounted before reload'
        ).toBeVisible({ timeout: 30_000 });

        // Hard reload — the in-memory access token is gone at this point.
        await page.reload();

        // The gate refreshes via the cookie; we must NOT be bounced to login and
        // the authenticated layout must render again.
        await expect(page).not.toHaveURL(/\/auth\/login/);
        await expect(
            page.locator(userMenuButton),
            'should still be authenticated after reload'
        ).toBeVisible({ timeout: 30_000 });

        // The recovered token is still memory-only.
        expect(
            await page.evaluate(() => localStorage.getItem('accessToken')),
            'recovered access token must not be persisted to localStorage'
        ).toBeNull();
    });
});
