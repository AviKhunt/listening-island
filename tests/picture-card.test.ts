// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { PictureCard } from '../src/ui/picture';

const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));
function setting({ canShare = false } = {}) {
  const ways = { canShare: vi.fn(() => canShare), share: vi.fn(async (_: File) => undefined), save: vi.fn() };
  const closed = vi.fn();
  const card = new PictureCard(closed, ways);
  document.body.replaceChildren(card.element);
  const picture = document.createElement('canvas');
  picture.toBlob = (done) => done(new Blob(['x'], { type: 'image/jpeg' }));
  const button = (name: string) => [...card.element.querySelectorAll('button')].find(({ textContent }) => textContent === name)!;
  return { card, ways, picture, button, closed };
}

beforeEach(() => void document.body.replaceChildren());

describe('the picture somebody took', () => {
  test('can be seen, described and saved', async () => {
    const { card, ways, picture, button } = setting();
    card.show(picture, 'The island: night in summer.');
    await wait();
    expect(card.element.open).toBe(true);
    expect(picture.getAttribute('aria-label')).toBe('The island: night in summer.');
    button('Save the picture').click();
    const [file] = ways.save.mock.calls[0]!;
    expect([file.name, file.type]).toEqual(['listening-island.jpg', 'image/jpeg']);
    expect(card.element.textContent).toContain('It is in your downloads.');
    expect(button('Share it').hidden, 'where that is not possible').toBe(true);
  });

  test('can be shared where the device knows how', async () => {
    const { card, ways, picture, button } = setting({ canShare: true });
    card.show(picture, '');
    await wait();
    button('Share it').click();
    expect(ways.share).toHaveBeenCalledOnce();
  });

  test('says so when sharing went wrong, and nothing when somebody changed their mind', async () => {
    const { card, ways, picture, button } = setting({ canShare: true });
    card.show(picture, '');
    await wait();
    ways.share.mockRejectedValueOnce(new DOMException('no', 'AbortError'));
    button('Share it').click();
    await wait();
    expect(card.element.textContent).not.toContain('did not work');
    ways.share.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'));
    button('Share it').click();
    await wait();
    expect(card.element.textContent).toContain('Sharing did not work. Save the picture instead.');
  });

  test('tells when it has been put away, so that the keyboard has somewhere to go', async () => {
    const { card, picture, closed } = setting();
    card.show(picture, '');
    await wait();
    card.element.close();
    await wait();
    expect(closed).toHaveBeenCalledOnce();
  });

  test('cannot be saved before it is ready, and says so if it never will be', async () => {
    const { card, picture, button } = setting();
    picture.toBlob = (done) => void setTimeout(() => done(null));
    card.show(picture, '');
    expect(button('Save the picture').disabled).toBe(true);
    await wait();
    await wait();
    expect(button('Save the picture').disabled).toBe(true);
    expect(card.element.textContent).toContain('could not make a file');
  });

  test('a new one replaces the one before', async () => {
    const { card, picture } = setting();
    card.show(picture, 'first');
    await wait();
    card.element.close();
    const second = document.createElement('canvas');
    second.toBlob = picture.toBlob;
    card.show(second, 'second');
    await wait();
    expect([...card.element.querySelectorAll('canvas')]).toEqual([second]);
    expect(card.element.textContent).not.toContain('downloads');
  });
});
