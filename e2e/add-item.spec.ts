import { test, expect } from '@playwright/test';

test.describe('BackLogd core flow', () => {
  test('add a movie by hand, mark it watched, and keep it across reloads', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Your library is empty')).toBeVisible();

    await page.getByRole('link', { name: 'Find something to watch' }).click();
    await page.getByRole('button', { name: 'Add by hand' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Movie' }).click();
    await dialog.getByLabel('Title').fill('Blade Runner 2049');
    await dialog.getByRole('button', { name: 'Add to library' }).click();

    // Lands on the new title.
    await expect(page.getByRole('heading', { name: 'Blade Runner 2049' })).toBeVisible();
    await page.getByRole('button', { name: 'Mark as watched' }).click();
    await page.getByRole('radio', { name: '4.5 out of 5 stars' }).click();
    await expect(page.getByRole('radio', { name: '4.5 out of 5 stars' })).toBeChecked();

    await page.reload();
    await expect(page.getByRole('button', { name: /^Status: Watched/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: '4.5 out of 5 stars' })).toBeChecked();

    // Removing it can be undone.
    await page.getByRole('button', { name: 'More options' }).click();
    await page.getByRole('menuitem', { name: 'Remove from library' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('link', { name: 'Movies' }).click();
    await expect(page.getByRole('link', { name: /Blade Runner 2049/ })).toBeVisible();
  });
});
