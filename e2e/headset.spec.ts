import { expect, ISLAND, test } from './island';

/** The parts of the emulated headset that are used here. */
interface Emulator {
  readonly XRDevice: new (kind: unknown) => { installRuntime(options: { forceInstall: boolean }): void };
  readonly metaQuest3: unknown;
}

declare global {
  var IWER: Emulator;
  var worn: XRSession | null;
}

test('puts on a headset, stands on the shell, and takes it off again', async ({ page }) => {
  await page.addInitScript({ path: 'node_modules/iwer/build/iwer.min.js' });
  await page.addInitScript(() => {
    new IWER.XRDevice(IWER.metaQuest3).installRuntime({ forceInstall: true });
    const { xr } = navigator;
    const request = xr?.requestSession.bind(xr);
    if (!xr || !request) throw new Error('The emulated headset did not start.');
    xr.requestSession = async (mode, options) => {
      const session = await request(mode, options);
      globalThis.worn = session;
      session.addEventListener('end', () => (globalThis.worn = null));
      return session;
    };
  });
  await page.goto(ISLAND);
  await page.getByRole('button', { name: 'Enter in VR' }).click();
  await expect.poll(() => page.evaluate(() => globalThis.worn?.visibilityState)).toBe('visible');
  await test.step('the lenses are being drawn to', async () => {
    const frames = await page.evaluate(() => new Promise<number>((done) => {
      let count = 0;
      const next = (): void => void (++count === 3 ? done(count) : globalThis.worn?.requestAnimationFrame(next));
      globalThis.worn?.requestAnimationFrame(next);
    }));
    expect(frames).toBe(3);
  });
  await page.evaluate(() => globalThis.worn?.end());
  await expect.poll(() => page.evaluate(() => globalThis.worn)).toBeNull();
  await expect(page.getByRole('heading', { name: 'Listening Island' })).toBeVisible();
});
