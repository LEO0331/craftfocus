import { expect, test, type Page } from '@playwright/test';

test.skip(process.env.EXPO_PUBLIC_DATA_MODE !== 'local', 'Requires a Local Demo web export');
test.use({ locale: 'en-US' });

declare global {
  interface Window { __ambientMedia: HTMLAudioElement[]; }
}

async function observeMedia(page: Page) {
  await page.addInitScript(() => {
    window.__ambientMedia = [];
    window.Audio = new Proxy(window.Audio, {
      construct(target, args) {
        const media = Reflect.construct(target, args) as HTMLAudioElement;
        window.__ambientMedia.push(media);
        return media;
      },
    });
  });
}

async function playingMedia(page: Page) {
  return page.evaluate(() => window.__ambientMedia.filter((media) => !media.paused && media.readyState >= 2).length);
}

test('plays only on request, keeps music across routes, and pauses until manually resumed', async ({ page }) => {
  await observeMedia(page);
  const audioRequests: string[] = [];
  page.on('request', (request) => { if (/\.mp3(?:\?|$)/.test(request.url())) audioRequests.push(request.url()); });
  await page.goto('./');
  await expect(page.getByTestId('ambient-audio-player')).toBeVisible();
  await expect(page.getByTestId('audio-play-pause')).toHaveText('Play');
  await page.getByTestId('audio-controls').click();
  await page.getByTestId('audio-sound-lofi').click();
  await page.getByRole('button', { name: 'Increase volume', exact: true }).click();
  expect(await page.evaluate(() => window.__ambientMedia.length)).toBe(0);
  expect(audioRequests).toEqual([]);

  await page.getByTestId('audio-play-pause').click();
  await expect.poll(() => playingMedia(page)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__ambientMedia[0].currentTime)).toBeGreaterThan(0);
  const media = await page.evaluate(() => {
    const sound = window.__ambientMedia[0];
    return { src: sound.src, time: sound.currentTime, volume: sound.volume, loop: sound.loop };
  });
  expect(new URL(media.src).pathname).toMatch(/^\/craftfocus\/.*\.mp3$/);
  expect(media.volume).toBeCloseTo(0.4);
  expect(media.loop).toBe(true);

  await page.getByTestId('audio-controls').click();
  await page.getByRole('button', { name: 'Start Focus Session', exact: true }).click();
  await expect(page).toHaveURL(/\/focus$/);
  expect(await page.evaluate(() => window.__ambientMedia.length)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__ambientMedia[0].currentTime)).toBeGreaterThan(media.time);
  await expect.poll(() => playingMedia(page)).toBe(1);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => playingMedia(page)).toBe(0);
  await expect(page.getByTestId('audio-play-pause')).toHaveText('Play');
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await page.evaluate(() => window.__ambientMedia[0].paused)).toBe(true);
  const pausedTime = await page.evaluate(() => window.__ambientMedia[0].currentTime);
  await page.getByTestId('audio-play-pause').click();
  await expect.poll(() => playingMedia(page)).toBe(1);
  expect(await page.evaluate(() => window.__ambientMedia.length)).toBe(1);
  await expect.poll(() => page.evaluate(() => window.__ambientMedia[0].currentTime)).toBeGreaterThan(pausedTime);

  await page.reload();
  await expect(page.getByTestId('audio-play-pause')).toHaveText('Play');
  await page.getByTestId('audio-controls').click();
  await expect(page.getByText('Volume 40%', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__ambientMedia.length)).toBe(0);
  await page.getByTestId('audio-play-pause').click();
  await expect.poll(() => playingMedia(page)).toBe(1);
  expect(await page.evaluate(() => window.__ambientMedia[0].src)).toBe(media.src);

  // The existing web shell declares a 360px minimum viewport width.
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByTestId('audio-sound-white')).toBeVisible();
  await expect(page.getByTestId('audio-sound-brown')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByTestId('audio-sound-brown').click();
  await expect.poll(() => playingMedia(page)).toBe(1);
  await page.getByTestId('audio-sound-white').click();
  await expect.poll(() => playingMedia(page)).toBe(1);
  expect(await page.evaluate(() => window.__ambientMedia.filter((media) => media.src).length)).toBe(1);
});

test('shows a retry action after an audio download fails without blocking the app', async ({ page }) => {
  await observeMedia(page);
  let failDownload = true;
  await page.route('**/*.mp3', (route) => failDownload ? route.abort('failed') : route.continue());
  await page.goto('./');
  await page.getByTestId('audio-play-pause').click();
  await expect(page.getByTestId('audio-play-pause')).toHaveText('Retry');
  await expect(page.getByRole('button', { name: 'Start Focus Session', exact: true })).toBeEnabled();
  expect(await playingMedia(page)).toBe(0);
  failDownload = false;
  await page.getByTestId('audio-play-pause').click();
  await expect.poll(() => playingMedia(page)).toBe(1);
  await expect(page.getByTestId('audio-play-pause')).toHaveText('Pause');
});
