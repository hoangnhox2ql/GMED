import { test, expect } from '@playwright/test';
import { login } from './helpers';

/**
 * Write-path safety net for the TanStack Query pilot (sample-type read hook).
 * Creating then deleting a sample type exercises the create/delete mutations AND
 * proves the list refreshes via the migrated query's refetch. Self-cleaning: the
 * row it creates is deleted at the end, so the table does not accumulate.
 */
test.describe('sample-type CRUD (TanStack pilot write-path)', () => {
    test('create then delete a sample type, list refreshes via query refetch', async ({
        page
    }) => {
        const code = `E2E${Date.now()}`;
        await login(page);
        await page.goto('/sample_type');
        await expect(page.locator('.p-datatable').first()).toBeVisible({ timeout: 30_000 });

        // --- Create ---
        await page.getByRole('button', { name: 'Thêm danh mục mẫu' }).click();
        await expect(page.getByText('Thêm danh mục mẫu mới')).toBeVisible();
        await page.locator('#sample_type_code').fill(code);
        await page.locator('#type_name').fill('E2E Sample Type');
        // Backend requires a non-empty storage_conditions (the form does not enforce it).
        await page.locator('#storage_conditions').fill('2-8°C');
        await page.getByRole('button', { name: 'Thêm mới' }).click();

        // The new row appears — the list refetched through the migrated useQuery.
        await expect(page.getByText(code)).toBeVisible({ timeout: 30_000 });

        // --- Delete (cleanup + delete write-path) ---
        const row = page.locator('tr', { hasText: code });
        await row.locator('button:has(.pi-trash)').click();
        await page.locator('.p-confirm-dialog-accept').click();

        // Row is gone after the refetch.
        await expect(page.getByText(code)).toHaveCount(0, { timeout: 30_000 });
    });
});
