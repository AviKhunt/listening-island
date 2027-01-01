import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, ISLAND, test, type Island } from './island';

const problems = async (page: Page): Promise<unknown[]> => (await new AxeBuilder({ page }).analyze()).violations;
const games = (page: Page) => page.getByRole('group', { name: 'Draw or take a picture' });
const board = (page: Page) => page.getByRole('region', { name: 'Draw in the stars' });
const card = (page: Page) => page.getByRole('dialog', { name: 'Your picture' });
/** The first bytes of every JPEG. */
const JPEG = [0xff, 0xd8, 0xff];

/** A roof, a little off the middle of the sky. */
async function drawRoof(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const at = (x: number, y: number): [number, number] => [width * x, height * y];
  await page.mouse.move(...at(0.35, 0.45));
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.2), { steps: 6 });
  await page.mouse.move(...at(0.65, 0.45), { steps: 6 });
  await page.mouse.up();
}

async function getToKnow(island: Island): Promise<void> {
  await island.wake();
  await island.tell('I would rather not say');
  await expect(games(island.page)).toBeVisible();
}

test('a drawing becomes stars, and the picture of it can be kept', async ({ island, page, baseURL }) => {
  await getToKnow(island);
  await games(page).getByRole('button', { name: 'Draw' }).click();
  await expect(board(page)).toBeVisible();
  await expect(island.picture).toHaveAccessibleName(/night/);
  expect(await problems(page), 'while drawing').toEqual([]);
  await drawRoof(page);
  await board(page).getByRole('button', { name: 'Give it to the stars' }).click();
  await expect(board(page)).toBeHidden();
  await expect(island.picture).toHaveAccessibleName(/a drawing made of stars/);

  await games(page).getByRole('button', { name: 'Picture' }).click();
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByRole('img')).toHaveAccessibleName(/a drawing made of stars.*turtle/);
  expect(await problems(page), 'with a picture').toEqual([]);
  const [download] = await Promise.all([page.waitForEvent('download'), card(page).getByRole('button', { name: 'Save the picture' }).click()]);
  expect(download.suggestedFilename()).toBe('listening-island.jpg');
  const picture = await readFile(await download.path());
  expect([...picture.subarray(0, JPEG.length)]).toEqual(JPEG);
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(card(page)).toBeHidden();
  await test.step('nothing was sent anywhere', () => island.asked.forEach((address) => expect(new URL(address).origin).toBe(baseURL)));
});

test('whoever changes their mind has the island back at once, also with the keyboard', async ({ island, page }) => {
  await getToKnow(island);
  await games(page).getByRole('button', { name: 'Draw' }).press('Enter');
  await expect(board(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(board(page).getByRole('button', { name: 'Stop drawing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(board(page)).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Say something to the turtle' })).toBeFocused();
  await expect(island.picture).not.toHaveAccessibleName(/drawing/);
});

test('asking for it is enough, even before it is awake', async ({ island, page }) => {
  await island.arrive();
  await island.tell('Can I draw in the stars?');
  await expect(board(page)).toBeVisible();
  await expect(page.getByText('What are you called?'), 'nobody is asked for a name first').toHaveCount(0);
  await board(page).getByRole('button', { name: 'Stop drawing' }).click();
  await island.tell('Take a picture of us');
  await expect(card(page)).toBeVisible();
});

test('it likes to be stroked, and says so', async ({ island, page }) => {
  await getToKnow(island);
  const picture = await island.picture.elementHandle();
  /** Back and forth over its nose. A browser that is busy drawing would leave out most of a real movement. */
  const stroke = (): Promise<void> => page.evaluate((canvas) => {
    const { width, height } = canvas!.getBoundingClientRect();
    Array.from({ length: 24 }, (_, i) => new PointerEvent('pointermove', { clientX: width * (i % 2 ? 0.46 : 0.54), clientY: height * 0.4, pointerId: 1, pointerType: 'mouse', bubbles: true })).forEach((move) => canvas!.dispatchEvent(move));
  }, picture);
  await expect(async () => {
    await stroke();
    await page.waitForTimeout(1000);
    await stroke();
    // It only speaks once the hand has gone.
    await expect(island.words).toHaveText(/the spot|ice melted|on my account|down to the roots/, { timeout: 20_000 });
  }).toPass();
});

test('on the front page the text steps back for it, and returns', async ({ page }) => {
  await page.goto('/?island=live');
  const [link, heading] = [page.getByRole('link', { name: 'Draw in the stars' }), page.getByRole('heading', { name: 'Draw in its sky' })];
  await expect(page.getByRole('button', { name: 'Say it out loud' })).toBeEnabled();
  await link.click();
  await expect(board(page)).toBeVisible();
  await expect(heading).toBeHidden();
  await drawRoof(page);
  await board(page).getByRole('button', { name: 'Give it to the stars' }).click();
  await expect(page.getByRole('img', { name: /a drawing made of stars/ })).toBeAttached();
  await expect(heading).toBeVisible();
  await expect(page, 'nobody had to leave the page').toHaveURL(/island=live/);
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('everything for drawing is within reach on a phone', async ({ island, page }) => {
    await page.goto(ISLAND);
    await page.getByRole('button', { name: 'Type instead' }).tap();
    await island.tell('Draw in the stars');
    await expect(board(page)).toBeVisible();
    await drawRoof(page);
    for (const name of ['Give it to the stars', 'Start over', 'Stop drawing']) await expect(board(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    await board(page).getByRole('button', { name: 'Start over' }).tap();
    await expect(board(page).getByRole('button', { name: 'Give it to the stars' })).toBeHidden();
    await drawRoof(page);
    await board(page).getByRole('button', { name: 'Give it to the stars' }).tap();
    await expect(island.picture).toHaveAccessibleName(/a drawing made of stars/);
  });
});
