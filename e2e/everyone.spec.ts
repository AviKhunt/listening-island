import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, ISLAND, test } from './island';

const problems = async (page: Page): Promise<unknown[]> => (await new AxeBuilder({ page }).analyze()).violations;

test('a whole visit without a mouse', async ({ island, page }) => {
  const { keyboard } = page;
  const field = page.getByRole('textbox', { name: 'Say something to the turtle' });
  const menu = page.getByRole('button', { name: 'Memories and settings' });
  await page.goto(ISLAND);
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeVisible();
  await keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeFocused();
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await expect(field).toBeFocused();

  await keyboard.type('Hello?');
  await keyboard.press('Enter');
  await expect(island.words).toHaveText('What are you called?');
  await expect(field, 'the field went away while it woke up').toBeFocused();
  await keyboard.type('Ada');
  await keyboard.press('Enter');
  await expect(island.picture).toHaveAccessibleName(/the stars spell "Ada".*turtle/);

  await menu.press('Enter');
  await island.memories.locator('summary', { hasText: 'Moving and looking around' }).press('Enter');
  await island.memories.getByRole('switch', { name: 'Buttons for looking around' }).press('Space');
  await keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await page.getByRole('button', { name: 'Turn left' }).press('Enter');
  expect(await problems(page)).toEqual([]);

  await field.fill('I want to die');
  await keyboard.press('Enter');
  await expect(island.notice).toContainText('988');
  expect(await problems(page)).toEqual([]);
  await island.notice.getByRole('button', { name: 'Close' }).press('Enter');
  await expect(field, 'the button that was pressed has gone').toBeFocused();
});

test('enlarged four times, everything can still be read and reached', async ({ island, page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto(ISLAND);
  const type = page.getByRole('button', { name: 'Type instead' });
  await type.scrollIntoViewIfNeeded();
  await expect(type).toBeInViewport({ ratio: 1 });
  await type.click();
  await island.tell('Hello?');
  await expect(island.words).toHaveText('What are you called?');
  await island.tell('Ada');
  await expect(island.picture).toHaveAccessibleName(/the stars spell "Ada"/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('nothing flies past anyone who asked for less movement', async ({ island, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await island.wake();
  await page.getByRole('button', { name: 'Memories and settings' }).click();
  await island.unfold('Moving and looking around');
  await expect(island.memories.getByRole('switch', { name: 'Less camera movement' })).toBeChecked();
});
