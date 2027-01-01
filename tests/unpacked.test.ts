import { describe, expect, test, vi } from 'vitest';
import { hasRoom, UNPACKED, withUnpacked } from '../src/voice/unpacked';

const PAGE = 'https://island.example/assets/speech.worker.js';
const MODEL = 'https://huggingface.co/some/voice/resolve/123/onnx/';

const setting = () => {
  const fetch = vi.fn(async (_address: string | URL, _init?: RequestInit) => new Response());
  const asked = (): string => String(fetch.mock.lastCall?.[0]);
  return { fetch, asked, fetching: withUnpacked(fetch, PAGE) };
};

describe('the part of the voice that unpacks itself', () => {
  test('comes with the page, although the library looks for it beside the model', async () => {
    const { fetching, asked } = setting();
    await fetching(`${MODEL}${UNPACKED}.onnx`);
    expect(asked()).toMatch(/^https:\/\/island\.example\/.*flow-unpacked[^/]*\.onnx$/);
    await fetching(new URL(`${MODEL}${UNPACKED}.onnx`));
    expect(asked()).toMatch(/^https:\/\/island\.example\/.*flow-unpacked[^/]*\.onnx$/);
  });

  test('is left alone on a device with very little memory', () => {
    const [android, mac, iphone] = ['Android 16; Mobile', 'Macintosh; Intel Mac OS X', 'iPhone; CPU iPhone OS 26_1'].map((userAgent) => ({ userAgent }));
    expect([{ ...android, deviceMemory: 1 }, { ...android, deviceMemory: 2 }, iphone].some(hasRoom)).toBe(false);
    expect([{ ...android, deviceMemory: 4 }, { ...mac, deviceMemory: 8 }, mac].every(hasRoom)).toBe(true);
  });

  test('is the only file that does', async () => {
    const { fetching, asked, fetch } = setting();
    const init = { headers: { Range: 'bytes=0-0' } };
    await fetching(`${MODEL}flow_lm_q4f16.onnx_data`, init);
    expect(asked()).toBe(`${MODEL}flow_lm_q4f16.onnx_data`);
    expect(fetch.mock.lastCall?.[1]).toBe(init);
  });
});
