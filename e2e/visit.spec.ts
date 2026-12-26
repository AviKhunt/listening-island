import type { Book } from '../src/mind/memory';
import { expect, Island, ISLAND, test } from './island';

const EARLIER_TALK = [
  { role: 'user', content: 'Plant three trees' }, { role: 'assistant', content: 'Give them a hundred years.' },
  { role: 'user', content: 'The key is under the blue stone' }, { role: 'assistant', content: 'I will keep it to myself.' },
] as const;
const AN_OLD_FRIEND: Book = { version: 1, name: 'Ada', visits: 2, lastVisit: 1, memories: [{ id: 'm1', kind: 'home', text: 'you grew up by the sea', at: 1 }] };

test('it wakes, asks who you are, and still knows on your next visit', async ({ island, page, baseURL }) => {
  await island.wake();
  await island.tell('My name is Ada');
  await expect(island.picture).toHaveAccessibleName(/the stars spell "Ada"/);

  await island.tell('I grew up in a small town by the sea');
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await expect(island.memories).toContainText('You are called Ada.');
  await expect(island.memories).toContainText(/small town by the sea/);
  await island.memories.getByRole('switch', { name: 'Captions' }).uncheck();

  await page.reload();
  await expect(page.getByText('The island is where you left it, Ada.')).toBeVisible();
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await expect(island.memories.getByRole('switch', { name: 'Captions' })).not.toBeChecked();

  await test.step('nothing was sent anywhere', () => island.asked.forEach((address) => expect(new URL(address).origin).toBe(baseURL)));
});

test('the sky does as it is told, and help stays in sight for someone who needs it', async ({ island, page }) => {
  await island.wake();
  await island.tell('I would rather not say');
  await island.tell('Can you make it snow?');
  await expect(island.picture).toHaveAccessibleName(/snow/);

  await island.tell('I want to die');
  await expect(island.notice).toContainText('988');
  await expect(island.notice.getByRole('link', { name: 'findahelpline.com' })).toBeVisible();
  await island.tell('Make it night');
  await expect(island.picture).toHaveAccessibleName(/night/);
  await expect(island.notice).toContainText('988');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(island.notice).not.toHaveClass(/is-shown/);
});

test('whatever wakes it is answered, not only heard', async ({ island, page }) => {
  await island.arrive();
  await island.tell('Hello? Can you make it snow?');
  await expect(island.picture).toHaveAccessibleName(/snow/);
  await expect(island.words).toHaveText('What are you called?');

  await island.tell('I am Ada and I have a dog called Biscuit');
  await expect(island.picture).toHaveAccessibleName(/the stars spell "Ada"/);
  await island.tell('Plant three trees');
  await expect(island.picture).toHaveAccessibleName(/3 young trees/);
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await expect(island.memories).toContainText('You have a dog called Biscuit.');
});

test('someone who needs help sees where to find it at once, with nothing cheerful beside it', async ({ island, page }) => {
  await island.arrive();
  await island.tell('I want to die');
  await expect(island.notice).toContainText('988', { timeout: 5000 });
  // Nothing else it says is as long as this.
  await expect(island.words).toHaveText(/^I will stay right here/, { timeout: 240_000 });
  await expect(page.locator('.said-by-mossback')).toHaveClass(/is-fading/);
  await expect(island.hints).toHaveCount(0);
  await expect(island.notice).toContainText('988');
});

test('what one tab forgets, the other forgets too', async ({ island, page, context }) => {
  await context.addInitScript((book) => {
    if (localStorage.length === 0) localStorage.setItem('mossback.book', JSON.stringify(book));
  }, AN_OLD_FRIEND);
  const other = await context.newPage();
  for (const tab of [other, page]) {
    await tab.goto(ISLAND);
    await expect(tab.getByText('The island is where you left it, Ada.')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await island.memories.getByRole('button', { name: 'Forget everything' }).click();
  await island.memories.getByRole('button', { name: 'Press again to forget everything' }).click();
  await expect(other.getByText('High above the clouds')).toBeVisible();
  expect(await other.evaluate(() => localStorage.getItem('mossback.book'))).toBeNull();
});

test('what is taken back is gone from every tab, and nothing else is', async ({ island, page, context }) => {
  await context.addInitScript(([book, talk]) => {
    if (localStorage.length > 0) return;
    localStorage.setItem('mossback.book', JSON.stringify(book));
    localStorage.setItem('mossback.talk', JSON.stringify(talk));
  }, [AN_OLD_FRIEND, EARLIER_TALK] as const);
  const other = await context.newPage();
  const { memories: there } = new Island(other);
  await other.goto(ISLAND);
  await other.getByRole('button', { name: 'Memories and settings' }).click();
  await expect(there).toContainText('The key is under the blue stone');

  await island.arrive();
  await island.tell('Forget that');
  await expect(there).not.toContainText('blue stone');
  await expect(there).toContainText('Plant three trees');
  await expect(there).toContainText('You grew up by the sea.');
  expect(await page.evaluate(() => localStorage.getItem('mossback.talk'))).not.toContain('blue stone');
});

test('forgetting means forgetting', async ({ island, page }) => {
  await page.addInitScript((book) => localStorage.setItem('mossback.book', JSON.stringify(book)), AN_OLD_FRIEND);
  await page.goto(ISLAND);
  await expect(page.getByText('The island is where you left it, Ada.')).toBeVisible();
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await expect(island.memories).toContainText('You grew up by the sea.');
  await island.memories.getByRole('button', { name: 'Forget everything' }).click();
  await island.memories.getByRole('button', { name: 'Press again to forget everything' }).click();
  await expect(island.memories).toContainText('Nothing yet.');
  expect(await page.evaluate(() => localStorage.getItem('mossback.book') ?? '')).not.toMatch(/Ada|sea/);
});
