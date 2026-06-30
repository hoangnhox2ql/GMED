import { Page, BrowserContext, Cookie } from '@playwright/test';

/** Seeded E2E credentials (see backend/src/scripts/seed-e2e.ts). */
export const ADMIN = { username: 'admin', password: '123456' };

/**
 * Logs in through the real UI and waits until the app has navigated away from
 * the login page (router.push('/') on success). After this resolves:
 *  - localStorage.accessToken is set
 *  - the httpOnly `refreshToken` cookie is set on the frontend origin
 */
export async function login(page: Page): Promise<void> {
    await page.goto('/auth/login');
    await page.locator('#username').fill(ADMIN.username);
    await page.locator('input[type="password"]').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/auth/login'), {
        timeout: 45_000,
    });
}

/** Returns the `refreshToken` cookie from the browser context, if present. */
export async function getRefreshCookie(
    context: BrowserContext
): Promise<Cookie | undefined> {
    const cookies = await context.cookies();
    return cookies.find((c) => c.name === 'refreshToken');
}
