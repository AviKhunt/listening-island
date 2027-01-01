import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './island';

/** Drawn by the processor the island is too slow to live behind a page, so here it has to be asked for. */
const LIVING = '/?island=live';
const problems = async (page: Page): Promise<unknown[]> => (await new AxeBuilder({ page }).analyze()).violations;
const answer = (page: Page) => page.getByRole('textbox', { name: 'Say something to the turtle' });
/** Before that, its links still lead to the island's own page. */
const isHere = (page: Page): Promise<void> => expect(page.getByRole('button', { name: 'Say it out loud' })).toBeEnabled();
const sky = (page: Page) => page.getByRole('group', { name: 'Say something to the turtle' });

test('it wakes up behind the page, and does what is offered there', async ({ island, page }) => {
  await page.goto(LIVING);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(island.picture).toBeVisible();
  expect(await problems(page), 'asleep').toEqual([]);
  await page.getByRole('button', { name: 'Say hello' }).click();
  await expect(island.words).toHaveText('What are you called?');
  await expect(page, 'nobody had to leave the page').toHaveURL(LIVING);

  await sky(page).getByRole('button', { name: 'Make it snow' }).click();
  await expect(page.getByRole('img', { name: /snow/ })).toBeAttached();
  await page.getByRole('textbox', { name: 'I love' }).fill('the smell of rain');
  await page.getByRole('button', { name: 'Tell it' }).click();
  await expect(page.getByText('It remembers one thing about you.')).toBeVisible();
  await page.getByRole('button', { name: 'See what it remembers' }).click();
  await expect(island.memories.getByText('You love the smell of rain.')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await problems(page), 'awake').toEqual([]);
  expect(island.errors).toEqual([]);
});

test('the keyboard is enough to wake it, to tell it a name and to read on', async ({ island, page }) => {
  await page.goto(LIVING);
  await page.getByRole('button', { name: 'Say hello' }).focus();
  await page.keyboard.press('Enter');
  await expect(island.words).toHaveText('What are you called?');
  await expect(answer(page), 'where the answer goes').toBeFocused();
  await page.keyboard.type('Sam');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Sam. You came back.')).toBeAttached();
  const link = page.getByRole('link', { name: 'Practice an interview' });
  await link.focus();
  await expect(link).toBeInViewport();
});

test('whoever practices is alone with the turtle, and then finds the page again', async ({ page }) => {
  await page.goto(LIVING);
  const [link, heading] = [page.getByRole('link', { name: 'Practice an interview' }), page.getByRole('heading', { name: 'Practice with someone who only listens' })];
  await isHere(page);
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'I am done' })).toBeVisible();
  await expect(answer(page), 'where the answer goes').toBeFocused();
  await expect(heading).toBeHidden();
  const card = page.getByRole('region', { name: 'Practice' });
  await answer(page).fill('I like to find out why something is slow, and then to make it fast.');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'I am done' }).click();
  await expect(card, 'the only thing left with that name').toContainText('words');
  await page.getByRole('button', { name: 'Stop practicing' }).click();
  await expect(heading).toBeVisible();
  await expect(page).toHaveURL(LIVING);
});

test('on a phone, somebody who needs help sees where to find it, whatever they were reading', async ({ island, page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto(LIVING);
  await page.getByRole('button', { name: 'Say hello' }).click();
  await expect(island.words).toHaveText('What are you called?');
  await page.getByRole('heading', { name: 'It remembers you, and nobody else does' }).scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing sticks out').toBe(true);
  // Sent from the keyboard of the phone, which has to go away again so that the answer can be read.
  await page.getByRole('textbox', { name: 'I love' }).fill('the smell of rain');
  await page.keyboard.press('Enter');
  await expect(page.locator('.front .said-by-mossback')).toBeVisible();
  await expect(answer(page)).toBeVisible();

  await answer(page).fill('I want to die');
  await page.keyboard.press('Enter');
  await expect(island.notice).toContainText('988');
  await expect(island.notice).toBeVisible();
  await expect(island.notice).toBeInViewport({ ratio: 1 });
});

test('it can be stopped, and is still there when the window changes', async ({ page }) => {
  await page.goto(LIVING);
  await isHere(page);
  await page.getByRole('button', { name: 'Stop the movement' }).click();
  await expect(page.getByRole('button', { name: 'Let the island move' })).toBeVisible();
  await page.setViewportSize({ width: 900, height: 500 });
  // A picture of nothing takes next to no room.
  const middle = { x: 400, y: 120, width: 300, height: 200 };
  await expect.poll(async () => (await page.screenshot({ clip: middle })).length).toBeGreaterThan(20_000);
});

test('whoever asked for less movement gets pictures, and nothing else is fetched', async ({ island, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'Make it snow' })).toBeAttached();
  await expect(page.getByRole('link', { name: 'Visit the island' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeHidden();
  expect([...island.asked].filter((address) => address.includes('living'))).toEqual([]);
});

for (const programs of [0, 12]) test(`if the graphics card gives up after ${programs} programs, the pictures come back`, async ({ page }) => {
  await page.addInitScript((most) => {
    const { linkProgram } = WebGL2RenderingContext.prototype;
    let linked = 0;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      if (++linked > most) throw new Error('The graphics card has had enough.');
      linkProgram.call(this, program);
    };
  }, programs);
  await page.goto(LIVING);
  await expect(page.getByRole('link', { name: 'Visit the island' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeHidden();
  await page.getByText('Make it snow', { exact: true }).last().click();
  await expect(page.getByRole('img', { name: /^Snow falls around the turtle/ })).toBeVisible();
  await page.getByRole('link', { name: 'Practice an interview' }).click();
  await expect(page, 'the links lead somewhere again').toHaveURL(/play\/\?practice=interview/);
});
