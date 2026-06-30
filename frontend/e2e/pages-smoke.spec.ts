import { test, expect } from '@playwright/test';
import { login } from './helpers';

/**
 * Data-load safety net for the main authenticated list pages. These pages fetch
 * through the services/hooks that upcoming refactors (TanStack Query migration,
 * module dedup) will touch. A broken data layer shows up here as: bounce to
 * login, missing data table, or an uncaught page error.
 */
const LIST_PAGES = [
    { path: '/users', name: 'Users' },
    { path: '/sample_type', name: 'Sample types' },
    { path: '/test-catagolue', name: 'Test catalogue' },
    { path: '/test-indicators', name: 'Test indicators' },
    { path: '/test_list', name: 'Test list' },
    { path: '/device_managements/list-device', name: 'Devices' }
];

const USER_MENU = 'button.layout-topbar-button:has(i.pi-user)';

test.describe('authenticated pages smoke (refactor safety net)', () => {
    for (const pg of LIST_PAGES) {
        test(`${pg.name} loads and renders its data table`, async ({ page }) => {
            const pageErrors: string[] = [];
            page.on('pageerror', (e) => pageErrors.push(e.message));

            await login(page);
            await page.goto(pg.path);

            // Did not bounce to login (auth + initial fetch worked).
            await expect(page).not.toHaveURL(/\/auth\/login/);
            // Authenticated shell mounted.
            await expect(page.locator(USER_MENU)).toBeVisible({ timeout: 30_000 });
            // The list rendered (the data hook resolved).
            await expect(page.locator('.p-datatable').first()).toBeVisible({ timeout: 30_000 });

            expect(
                pageErrors,
                `uncaught page errors on ${pg.path}: ${pageErrors.join(' | ')}`
            ).toHaveLength(0);
        });
    }

    test('Role & permissions: roles table loads', async ({ page }) => {
        const pageErrors: string[] = [];
        page.on('pageerror', (e) => pageErrors.push(e.message));

        await login(page);
        await page.goto('/role-permissions');
        await expect(page).not.toHaveURL(/\/auth\/login/);
        // Tabbed page — the default view is the permission manager; switch to the
        // roles view to render the RoleTable (proves the roles fetch resolved).
        await page
            .getByRole('button', { name: 'Quản lý vai trò', exact: true })
            .first()
            .click();
        await expect(page.locator('.p-datatable').first()).toBeVisible({ timeout: 30_000 });
        expect(
            pageErrors,
            `uncaught page errors on /role-permissions: ${pageErrors.join(' | ')}`
        ).toHaveLength(0);
    });

    test('Users list shows the seeded admin user', async ({ page }) => {
        await login(page);
        await page.goto('/users');
        await expect(page.locator('.p-datatable')).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText('admin', { exact: false }).first()).toBeVisible({
            timeout: 30_000
        });
    });
});
