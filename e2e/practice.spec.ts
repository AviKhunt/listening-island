import AxeBuilder from '@axe-core/playwright';
import { expect, ISLAND, test } from './island';

const ANSWER = 'Basically, I build the parts of a website that nobody sees. Last year I basically rebuilt the search of a shop, because it took nine seconds. I measured it first, and then I changed one query.';

test('somebody practices an interview, and nothing of it is kept', async ({ island, page }) => {
  const card = page.getByRole('region', { name: 'Practice' });
  const say = (choice: string): Promise<void> => island.hints.filter({ hasText: choice }).click();
  await page.goto(`${ISLAND}?practice=interview`);
  await expect(page.getByText('Wake the turtle and practice out loud.')).toBeVisible();
  await page.getByRole('button', { name: 'Type instead' }).click();
  await page.getByRole('button', { name: 'Hello?' }).click();
  await expect(card.getByRole('heading')).toHaveText('Tell me about yourself.');
  await expect(card.getByRole('timer')).toBeVisible();

  await island.tell(ANSWER);
  await expect(card).toContainText('36 words so far');
  await say('I am done');
  await expect(card).toContainText('There is room for more.');
  await expect(card).toContainText('“basically” twice');
  await card.getByText('Read what I heard').click();
  await expect(card.locator('mark')).toHaveText(['Basically', 'basically']);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await say('Next question');
  await expect(card.getByRole('heading')).not.toHaveText('Tell me about yourself.');
  await say('Stop practicing');
  await expect(card).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/website|query|Tell me about yourself/);
});

test('whoever needs help while practicing gets help, and no measurements', async ({ island, page }) => {
  await island.wake();
  await island.tell('Can we practice an interview?');
  const card = page.getByRole('region', { name: 'Practice' });
  await expect(card).toBeVisible();
  // Typed in a hurry, it is still a cry for help.
  await island.tell('im thinking about sucide');
  await expect(island.notice).toContainText('988');
  await expect(card).toBeHidden();
});
