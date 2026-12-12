import { expect, test } from '@playwright/test';

test.describe('Police & Kallan E2E Flows', () => {
  test('renders home, switches language EN/ML, and navigates character gallery', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Police & Kallan/i })).toBeVisible();

    // Switch to Malayalam
    await page.getByRole('button', { name: /Switch language/i }).click();
    await expect(page.getByRole('heading', { name: /പോലീസ് & കള്ളൻ/ })).toBeVisible();

    // Switch back to English
    await page.getByRole('button', { name: /Switch language/i }).click();
    await expect(page.getByRole('heading', { name: /Police & Kallan/i })).toBeVisible();

    await page.goto('/characters');
    await expect(page.getByRole('heading', { name: 'King' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Thief' })).toBeVisible();
  });

  test('plays a complete 4-round single-player game and persists results', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/play/single');
    await expect(page.getByText(/Game Setup/i)).toBeVisible();

    // Advance to Step 4 (Rounds & Characters) and select 4 Rounds
    await page.getByRole('button', { name: /Next/i }).click();
    await page.getByRole('button', { name: /Next/i }).click();
    await expect(page.getByRole('heading', { name: 'Rounds & Characters' })).toBeVisible();
    await page.getByRole('button', { name: '4 Rounds' }).click();

    await page.getByRole('button', { name: /Start Game/i }).click();
    await expect(page).toHaveURL(/\/game/, { timeout: 15_000 });

    for (let round = 1; round <= 4; round++) {
      await expect(page.getByText(`Round ${round} of 4`)).toBeVisible();

      // Shuffle
      await page.getByRole('button', { name: /Shuffle Chits/i }).click();

      // Wait until CHIT_SELECTION reaches human turn and an enabled chit is clickable
      const chitButton = page.locator('button[aria-label^="Folded paper chit"]:not([disabled])').first();
      await chitButton.waitFor({ state: 'visible', timeout: 15_000 });
      await chitButton.click();

      // Private reveal -> hide character
      const hideBtn = page.getByRole('button', { name: /Hide Character/i });
      await hideBtn.waitFor({ state: 'visible', timeout: 10_000 });
      await hideBtn.click();

      // Wait for Police Announcement (after bots finish picking)
      const beginGuessBtn = page.getByRole('button', { name: /Begin Guessing/i });
      await beginGuessBtn.waitFor({ state: 'visible', timeout: 15_000 });
      await beginGuessBtn.click();

      // Guessing: either human is Police or bot is Police
      const viewScoresBtn = page.getByRole('button', { name: /View Round Scores/i });
      const suspectBtn = page.locator('button:has-text("Hidden Role"):not([disabled])').first();

      await Promise.race([
        suspectBtn.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {}),
        viewScoresBtn.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {}),
      ]);

      if (await suspectBtn.isVisible()) {
        await suspectBtn.click();
        await page.getByRole('button', { name: /Confirm Guess/i }).click();
      }

      await viewScoresBtn.waitFor({ state: 'visible', timeout: 15_000 });
      await viewScoresBtn.click();

      if (round < 4) {
        await page.getByRole('button', { name: /Next Round/i }).click();
      } else {
        await page.getByRole('button', { name: /See Final Results/i }).click();
      }
    }

    await expect(page).toHaveURL(/\/results/);
    await expect(page.getByText(/Game Completed!/i)).toBeVisible();
  });

  test('works cleanly on mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/play/local');
    await expect(page.getByText(/Game Setup/i)).toBeVisible();

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
  });
});
