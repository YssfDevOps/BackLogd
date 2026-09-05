import { test, expect } from '@playwright/test';

test.describe('BackLogd core flow', () => {
  test('add a custom movie and confirm it persists across reload', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Your library is empty')).toBeVisible();

    // Go to the Add page and create a custom entry (no API key required).
    await page.getByRole('link', { name: /Add your first title/i }).click();
    await expect(page.getByText('Search & Add', { exact: true })).toBeVisible();

    await page.getByLabel('Title *').fill('Blade Runner 2049');
    await page.getByLabel('Genres (optional)').fill('Sci-Fi, Drama');
    await page.getByRole('button', { name: 'Add to library' }).click();

    await expect(page.getByText(/Added custom entry/i)).toBeVisible();

    // It should appear in the Movies library.
    await page.getByRole('link', { name: 'Movies' }).click();
    await expect(page.getByText('Blade Runner 2049')).toBeVisible();

    // Reload the page: IndexedDB should retain the item.
    await page.reload();
    await page.getByRole('link', { name: 'Movies' }).click();
    await expect(page.getByText('Blade Runner 2049')).toBeVisible();

    // Open detail and edit personal status + rating.
    await page.getByRole('button', { name: /Open Blade Runner 2049/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Completed' }).click();
    await page.getByRole('tab', { name: 'Details' }).click();
    await page.getByLabel('Rating').fill('9');
    await page.getByRole('button', { name: 'Close details' }).click();

    // Reload again and confirm the edit persisted.
    await page.reload();
    await page.getByRole('link', { name: 'Movies' }).click();
    await page.getByRole('button', { name: /Open Blade Runner 2049/i }).click();
    await page.getByRole('tab', { name: 'Details' }).click();
    await expect(page.getByLabel('Rating')).toHaveValue('9');
    await page.getByRole('tab', { name: 'Progress' }).click();
    await expect(page.getByRole('button', { name: 'Status' })).toContainText('Completed');
  });
});
