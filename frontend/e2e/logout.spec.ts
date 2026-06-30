import { test, expect } from '@playwright/test';
import { login, getRefreshCookie } from './helpers';

/**
 * Logout must fully de-authenticate a shared lab workstation: clear client
 * storage, clear the httpOnly refresh cookie (DELETE /api/auth), and redirect
 * to the login page.
 */
test.describe('logout', () => {
    test('clears tokens, clears the httpOnly cookie, and redirects to login', async ({
        page,
        context,
    }) => {
        await login(page);
        expect(await getRefreshCookie(context), 'logged in: cookie present').toBeTruthy();
        expect(
            await page.evaluate(() => localStorage.getItem('userId')),
            'logged in: client session present'
        ).toBeTruthy();

        // Open the topbar user menu (pi-user button) and click "Đăng xuất".
        // Wait for the authenticated layout to mount first (it appears a beat
        // after the post-login redirect).
        const profileBtn = page.locator('button.layout-topbar-button:has(i.pi-user)');
        await profileBtn.waitFor({ state: 'visible', timeout: 30_000 });
        await profileBtn.click();
        await page.getByText('Đăng xuất').click();

        await page.waitForURL('**/auth/login', { timeout: 30_000 });

        // Client storage is wiped (the in-memory access token is cleared too,
        // but it is not observable from the page; userId is the storage signal).
        expect(
            await page.evaluate(() => localStorage.getItem('userId')),
            'client storage should be cleared'
        ).toBeNull();

        // The httpOnly refresh cookie is cleared (removed, or emptied via Max-Age=0).
        const rc = await getRefreshCookie(context);
        expect(
            rc === undefined || rc.value === '',
            'refresh cookie should be cleared'
        ).toBeTruthy();
    });
});
