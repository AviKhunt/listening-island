import type { Page } from '@playwright/test';
import { expect, test } from './island';

/** Grass near the lower right corner of the picture, clear of everything written over it. */
const GRASS = { x: 440, y: 376, width: 180, height: 20 };
/** How bright it has to be at noon, from 0 to 255. In the shade it stays far below. */
const SUNLIT = 60;

/** Some phones claim that their graphics card can compare depths, and then it finds everything in shadow. */
async function findEverythingInShadow(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const { texParameteri } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.texParameteri = function (target, name, value) {
      texParameteri.call(this, target, name, name === this.TEXTURE_COMPARE_FUNC ? this.NEVER : value);
    };
  });
}

async function brightness(page: Page, clip: typeof GRASS): Promise<number> {
  const picture = [...(await page.screenshot({ clip }))];
  return page.evaluate(async (bytes) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const paper = new OffscreenCanvas(1, 1).getContext('2d')!;
    paper.imageSmoothingQuality = 'high';
    paper.drawImage(image, 0, 0, 1, 1);
    const [red, green, blue] = paper.getImageData(0, 0, 1, 1).data;
    return 0.21 * red! + 0.72 * green! + 0.07 * blue!;
  }, picture);
}

for (const { name, prepare } of [
  { name: 'the sun shines on the meadow', prepare: async () => undefined },
  { name: 'the sun shines on the meadow, even where the graphics card cannot tell what is in shadow', prepare: findEverythingInShadow },
]) {
  test(name, async ({ island, page }) => {
    await prepare(page);
    await island.arrive();
    await island.tell('make it noon');
    await expect.poll(() => brightness(page, GRASS), { intervals: [2000] }).toBeGreaterThan(SUNLIT);
  });
}
