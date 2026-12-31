import { devices, type Locator, type Page } from '@playwright/test';
import { expect, ISLAND, test } from './island';

const { viewport, userAgent, hasTouch, isMobile } = devices['iPhone 15'];
test.use({ viewport, userAgent, hasTouch, isMobile });

/** What an iPhone reports while its keyboard is up: less to see, and the page pushed out at the top. */
const ABOVE_THE_KEYBOARD = { offsetTop: 280, height: 330 };

async function openKeyboard(page: Page): Promise<void> {
  await page.evaluate((seen) => {
    const viewport = window.visualViewport!;
    Object.entries(seen).forEach(([name, value]) => Object.defineProperty(viewport, name, { configurable: true, value }));
    viewport.dispatchEvent(new Event('resize'));
  }, ABOVE_THE_KEYBOARD);
}

async function closeKeyboard(page: Page): Promise<void> {
  await page.evaluate((names) => {
    const viewport = window.visualViewport!;
    names.forEach((name) => Reflect.deleteProperty(viewport, name));
    viewport.dispatchEvent(new Event('resize'));
  }, Object.keys(ABOVE_THE_KEYBOARD));
}

async function reach(place: Locator): Promise<readonly [top: number, bottom: number]> {
  const { y, height } = (await place.boundingBox())!;
  return [y, y + height];
}

test('everything fits on the screen', async ({ page }) => {
  await page.goto(ISLAND);
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Type instead' })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('what you write and the picture stay above the keyboard', async ({ island, page }) => {
  const field = page.getByRole('textbox', { name: 'Say something to the turtle' });
  const { offsetTop, height } = ABOVE_THE_KEYBOARD;
  await island.arrive();
  await openKeyboard(page);
  await expect.poll(() => reach(island.picture)).toEqual([offsetTop, offsetTop + height]);
  const [top, bottom] = await reach(field);
  expect(top).toBeGreaterThan(offsetTop);
  expect(bottom).toBeLessThan(offsetTop + height);

  await field.fill('Hello?');
  await field.press('Enter');
  await closeKeyboard(page);
  await expect.poll(() => reach(island.picture)).toEqual([0, page.viewportSize()!.height]);
  await expect(island.words).toHaveText('What are you called?');

  await test.step('it does not ask for the keyboard again by itself, nor draw a frame around where it waits', async () => {
    await expect(field).not.toBeFocused();
    await expect(page.getByRole('group', { name: 'Things to try' })).toBeFocused();
    await expect(page.getByRole('group', { name: 'Things to try' })).toHaveCSS('outline-style', 'none');
  });
});
