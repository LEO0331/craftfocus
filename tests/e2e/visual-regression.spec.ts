import { expect, test } from '@playwright/test';

test.skip(process.env.CRAFTFOCUS_VISUAL !== '1' || process.env.EXPO_PUBLIC_DATA_MODE !== 'local', 'Opt-in deterministic visual baseline');
test.use({ locale: 'en-US', viewport: { width: 960, height: 800 }, deviceScaleFactor: 1 });

test('room appearance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-11-09T04:00:00Z') });
  await page.goto('room');
  await expect(page.getByText('My Focus Room')).toBeVisible();
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(page).toHaveScreenshot('room-and-gallery.png', { animations: 'disabled', maxDiffPixelRatio: 0.005 });
});

test('gallery appearance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-11-09T04:00:00Z') });
  await page.goto('room');
  const cell = page.getByRole('button', { name: 'Gallery cell 1,1 is empty' });
  await cell.scrollIntoViewIfNeeded();
  await expect(cell).toBeVisible();
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(page).toHaveScreenshot('gallery.png', { animations: 'disabled', maxDiffPixelRatio: 0.005 });
});
