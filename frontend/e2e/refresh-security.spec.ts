import { test, expect } from '@playwright/test';
import { login, getRefreshCookie } from './helpers';

/**
 * Regression coverage for the CRITICAL fix: the refresh flow used to be a
 * GET /api/auth handler that returned the raw refresh token to client JS.
 * It is now a server-only BFF route that returns ONLY the access token and
 * rotates the httpOnly cookie.
 */
test.describe('refresh-token security (BFF)', () => {
    test('POST /api/auth/refresh returns only an access token and never leaks the refresh token', async ({
        page,
        context,
    }) => {
        await login(page);

        const before = await getRefreshCookie(context);
        expect(before, 'should have a refresh cookie after login').toBeTruthy();
        const oldRefresh = before!.value;

        // Call the BFF route the way the axios interceptor does. context.request
        // shares the browser cookie jar, so the httpOnly cookie is sent.
        const res = await context.request.post('http://localhost:3000/api/auth/refresh');
        expect(res.status(), 'refresh should succeed').toBe(200);

        const body = await res.json();
        expect(body.accessToken, 'should return a fresh access token').toBeTruthy();
        expect(
            'refreshToken' in body,
            'response body MUST NOT contain a refresh-token field'
        ).toBe(false);
        // Defense in depth: no value in the body equals the refresh token.
        expect(JSON.stringify(body), 'body must not echo the refresh token').not.toContain(
            oldRefresh
        );

        // The httpOnly cookie is rotated to a new value, server-side.
        const after = await getRefreshCookie(context);
        expect(after, 'refresh cookie should still be present (rotated)').toBeTruthy();
        expect(after!.httpOnly).toBe(true);
        expect(after!.value, 'refresh cookie MUST be rotated to a new value').not.toBe(
            oldRefresh
        );
    });

    test('the old GET /api/auth refresh-token leak is gone', async ({ page, context }) => {
        await login(page);

        const res = await context.request.get('http://localhost:3000/api/auth');
        // The GET handler was removed → Next responds 405 (Method Not Allowed),
        // or 404 if the route is gone entirely. Either way: no token handler.
        expect([404, 405], `unexpected status ${res.status()}`).toContain(res.status());

        // And whatever it returns must never echo the refresh token.
        const rc = await getRefreshCookie(context);
        const text = await res.text();
        expect(text, 'response must not contain the refresh token').not.toContain(rc!.value);
    });
});
