import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, ISLAND, test } from './island';

const problems = async (page: Page): Promise<unknown[]> => (await new AxeBuilder({ page }).analyze()).violations;
const sentence = (page: Page, words: string) => page.getByRole('radio', { name: words });

for (const path of ['/', '/privacy/', '/404.html']) {
  test(`everyone can read and use ${path}`, async ({ island, page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link').first()).toBeVisible();
    expect(await problems(page)).toEqual([]);
    expect(island.errors).toEqual([]);
  });
}

test('what you say changes the sky, also without a mouse', async ({ page }) => {
  await page.goto('/');
  await sentence(page, 'Hello?').focus();
  await page.keyboard.press('ArrowRight');
  await expect(sentence(page, 'Make it snow')).toBeChecked();
  await expect(page.getByRole('img', { name: /^Snow falls around the turtle/ })).toBeVisible();
  await expect(page.getByText('Mossback says: Snow, then.')).toBeAttached();
  await expect(page.getByRole('img', { name: /in front of white clouds/ })).toBeHidden();
});

test('one button stops every picture that moves', async ({ page }) => {
  await page.goto('/');
  const running = (): Promise<number> => page.evaluate(() => [...document.querySelectorAll('video')].filter((film) => !film.paused).length);
  await expect.poll(running).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Stop the pictures' }).click();
  expect(await running()).toBe(0);
  await expect(page.getByRole('button', { name: 'Let the pictures move' })).toBeFocused();
});

test('leads to the island', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Visit the island' }).click();
  await expect(page).toHaveURL(ISLAND);
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeVisible();
});

for (const width of [320, 390]) {
  test(`nothing sticks out of a phone that is ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Visit the island' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test.describe('with JavaScript turned off', () => {
  test.use({ javaScriptEnabled: false });

  test('the turtle is awake already, and the sentences still work', async ({ page }) => {
    await page.goto('/');
    await expect.poll(() => page.locator('#hero-view img').evaluate((picture: HTMLImageElement) => picture.currentSrc)).toContain('hero-awake');
    await page.getByText('Call the whale', { exact: true }).last().click();
    await expect(page.getByRole('img', { name: /^A whale swims/ })).toBeVisible();
    await expect(page.locator('#take-all noscript p')).toBeVisible();
  });
});

test('once it is downloaded, the island opens without the internet', async ({ context, page }) => {
  await page.goto('/');
  const program = page.getByRole('listitem').filter({ hasText: 'Open without the internet' });
  await program.getByRole('button', { name: /^Download/ }).click();
  await expect(program).toContainText('Ready');
  await context.setOffline(true);

  await page.goto(ISLAND);
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeVisible();
  expect(await page.evaluate(() => crossOriginIsolated), 'it could not use several processor threads').toBe(true);
  await page.goto('/privacy/');
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
});
