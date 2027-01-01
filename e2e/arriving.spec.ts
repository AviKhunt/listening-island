import AxeBuilder from '@axe-core/playwright';
import { expect, ISLAND, test } from './island';

test('the title and the settings can be used by everyone', async ({ island, page }) => {
  await page.goto(ISLAND);
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Memories and settings' }).press('Enter');
  await expect(island.memories).toBeVisible();
  for (const name of ['What you talked about', 'Volume', 'Moving and looking around', 'Downloads', 'About']) await island.unfold(name);
  expect((await new AxeBuilder({ page }).include('.panel').analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Memories and settings' })).toBeFocused();
});

for (const { name, viewport } of [{ name: 'screen', viewport: { width: 1280, height: 720 } }, { name: 'phone', viewport: { width: 390, height: 844 } }]) {
  test(`on a ${name} the title is there before the program, and stays where it is`, async ({ page }) => {
    const [heading, speak] = [page.getByRole('heading', { name: 'Listening Island' }), page.getByRole('button', { name: 'Say hello' })];
    let deliver = (): void => undefined;
    const delivered = new Promise<void>((resolve) => (deliver = resolve));
    await page.route('**/assets/play-*.js', async (route) => {
      await delivered;
      await route.continue();
    });
    await page.setViewportSize(viewport);
    await page.goto(ISLAND, { waitUntil: 'commit' });
    await expect(heading).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(speak).toHaveCount(0);
    const before = await heading.boundingBox();
    deliver();
    await expect(speak).toBeVisible();
    expect(await heading.boundingBox()).toEqual(before);
  });
}

test('when the program never arrives, the page says what to do', async ({ page }) => {
  await page.route('**/assets/play-*.js', (route) => route.abort());
  await page.goto(ISLAND);
  const advice = page.getByText('check your connection and reload the page');
  await expect(advice).toHaveCSS('opacity', '0');
  await expect(advice).toHaveCSS('opacity', '1');
  await expect(advice).toBeInViewport({ ratio: 1 });
});

test.describe('with JavaScript turned off', () => {
  test.use({ javaScriptEnabled: false });

  test('it says what is missing', async ({ page }) => {
    await page.goto(ISLAND);
    await expect(page.getByRole('heading', { name: 'Listening Island' })).toBeVisible();
    // Looking for the words themselves would skip everything inside a noscript.
    const note = page.locator('noscript p');
    await expect(note).toBeInViewport({ ratio: 1 });
    expect(await note.innerText()).toContain('it needs JavaScript to be turned on');
    await expect(page.locator('.title-late')).toBeHidden();
  });
});

test('without a microphone it says what to do instead', async ({ page }) => {
  await page.goto(ISLAND);
  await page.getByRole('button', { name: 'Say hello' }).click();
  await expect(page.locator('.title-note')).toHaveClass(/is-problem/);
  await expect(page.locator('.title-note')).toContainText(/type/i);
});

test('where it cannot be drawn, the page says so', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(ISLAND);
  await expect(page.getByText('This page draws with WebGL 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
