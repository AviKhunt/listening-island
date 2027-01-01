import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Where the island is. The front page only tells about it. */
export const ISLAND = '/play/';

/** What a visitor can see and do. Nothing here reaches inside the program. */
export class Island {
  /** Every address the page has asked for. */
  readonly asked = new Set<string>();
  readonly errors: string[] = [];

  constructor(readonly page: Page) {
    page.on('request', (request) => /^https?:/.test(request.url()) && this.asked.add(request.url()));
    page.on('pageerror', (error) => this.errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && this.errors.push(message.text()));
  }

  /** The last sentence Mossback said, the way a screen reader is told. */
  get words(): Locator {
    return this.page.getByRole('log', { name: 'What the turtle says' }).locator('p').last();
  }

  /** The picture describes itself for those who cannot see it. */
  get picture(): Locator {
    return this.page.getByRole('img', { name: /^The island: / });
  }

  get notice(): Locator {
    return this.page.locator('.notice');
  }

  get memories(): Locator {
    return this.page.getByRole('dialog', { name: 'Memories and settings' });
  }

  /** What is only needed now and then is folded away in there, under a name. */
  async unfold(name: string): Promise<void> {
    await this.memories.getByRole('heading', { name, exact: true }).click();
  }

  async tell(text: string): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Say something to the turtle' }).fill(text);
    await this.page.getByRole('button', { name: 'Send' }).click();
  }

  get hints(): Locator {
    return this.page.getByRole('group', { name: 'Things to try' }).getByRole('button');
  }

  /** Past the title without a microphone, with Mossback still asleep. */
  async arrive(): Promise<void> {
    await this.page.goto(ISLAND);
    await this.page.getByRole('button', { name: 'Type instead' }).click();
  }

  /** From the title to the first thing it says. */
  async wake(): Promise<void> {
    await this.arrive();
    await this.page.getByRole('button', { name: 'Hello?' }).click();
    await expect(this.words).toHaveText('What are you called?');
  }
}

export const test = base.extend<{ island: Island }>({
  island: async ({ page }, use) => {
    const island = new Island(page);
    await use(island);
    expect(island.errors).toEqual([]);
  },
});

export { expect };
