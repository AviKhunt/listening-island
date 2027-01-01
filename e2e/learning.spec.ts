import { expect, ISLAND, test } from './island';

/** The only other place anything may come from. Large files are handed over to one of its own mirrors. */
const MODEL_LIBRARY = /^https:\/\/(?:[\w-]+\.)*(?:huggingface\.co|hf\.co)$/;

test('learns something new, from the one place it is allowed to ask', async ({ island, page, baseURL }) => {
  await page.goto(ISLAND);
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await island.unfold('Downloads');
  // The language model names it too, because the two belong together.
  const meaning = island.memories.getByRole('listitem').filter({ has: page.getByText('Catch your meaning', { exact: true }) });
  await meaning.getByRole('button', { name: /^Download/ }).click();
  await expect(meaning).toContainText(/Ready|Try again/);
  await expect(meaning).toContainText('Ready');
  const elsewhere = [...island.asked].map((address) => new URL(address)).filter(({ origin }) => origin !== baseURL);
  expect(elsewhere).not.toEqual([]);
  elsewhere.forEach(({ origin }) => expect(origin).toMatch(MODEL_LIBRARY));
  // Only the version that was tested, never whatever is newest today.
  elsewhere.filter(({ pathname }) => pathname.includes('/resolve/')).forEach(({ pathname }) => expect(pathname).toMatch(/\/resolve\/[0-9a-f]{40}\//));
});

test('what is downloaded on the front page is known to the turtle behind it, and the other way round', async ({ island, page }) => {
  await page.goto('/?island=live');
  await page.getByRole('button', { name: 'Say hello' }).click();
  await expect(island.words).toHaveText('What are you called?');
  const named = { has: page.getByText('Catch your meaning', { exact: true }) };
  const onThePage = page.getByRole('region', { name: 'Take it with you' }).getByRole('listitem').filter(named);
  await onThePage.getByRole('button', { name: /^Download/ }).click();
  await expect(onThePage).toContainText('Ready');
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await island.unfold('Downloads');
  await expect(island.memories.getByRole('listitem').filter(named)).toContainText('Ready');
});

test('never downloads again by itself what the browser has thrown away', async ({ island, page, baseURL }) => {
  await page.addInitScript(() => localStorage.setItem('mossback.abilities', JSON.stringify(['voice', 'instinct'])));
  await page.goto(ISLAND);
  await expect(page.getByText('Speaking downloads about 133 MB')).toBeVisible();
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await island.unfold('Downloads');
  await expect(island.memories.getByRole('button', { name: 'Download: Catch your meaning' })).toBeVisible();
  expect([...island.asked].filter((address) => new URL(address).origin !== baseURL)).toEqual([]);
});
