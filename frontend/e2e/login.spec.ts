import { test, expect } from '@playwright/test';
import { login, getRefreshCookie } from './helpers';

test.describe('login', () => {
    test('keeps the access token in memory (not localStorage) and the refresh token in an httpOnly cookie', async ({
        page,
        context,
    }) => {
        await login(page);

        // The access token is held in an in-memory store, NOT persisted to
        // localStorage — it must not be readable out of storage.
        const lsToken = await page.evaluate(() => localStorage.getItem('accessToken'));
        expect(lsToken, 'access token must NOT be in localStorage (in-memory only)').toBeNull();

        // The refresh token lives only in an httpOnly, SameSite=Strict cookie.
        const rc = await getRefreshCookie(context);
        expect(rc, 'refreshToken cookie should be set').toBeTruthy();
        expect(rc!.httpOnly, 'refresh cookie MUST be httpOnly').toBe(true);
        expect(rc!.sameSite, 'refresh cookie should be SameSite=Strict').toBe('Strict');

        // ...and the refresh token must not be reachable from document.cookie.
        const docCookie = await page.evaluate(() => document.cookie);
        expect(docCookie, 'document.cookie must not expose the refresh token').not.toContain(
            'refreshToken'
        );
    });
});
