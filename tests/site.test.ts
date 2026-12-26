// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { hintsFor } from '../src/app/hints';
import { drift } from '../src/site/drift';
import { Hero } from '../src/site/hero';
import { installHelp } from '../src/site/install';
import { Motion, mayMove } from '../src/site/motion';
import { Reel } from '../src/site/reel';
import { Skies } from '../src/site/skies';
import { initialWorld } from '../src/world/state';

const PAGES = ['index.html', 'play/index.html', 'privacy/index.html', '404.html'] as const;
const page = readFileSync('index.html', 'utf8');
const show = (html: string): void => void (document.body.innerHTML = html.slice(html.indexOf('<body'), html.indexOf('</body>')).replace(/^<body[^>]*>/, ''));

/** Films do not run in here, so this stands in for them. */
function projector({ refuses = null as string | null } = {}) {
  const running = new Set<HTMLMediaElement>();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async function (this: HTMLMediaElement) {
    if (refuses) throw new DOMException('No.', refuses);
    running.add(this);
    this.dispatchEvent(new Event('playing'));
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    running.delete(this);
  });
  return { running, showing: () => [...running].map((film) => film.getAttribute('src')) };
}

/** Everything is in view until a test says otherwise. */
function eyes() {
  const watchers = new Set<(seen: boolean) => void>();
  class Watcher {
    constructor(private readonly report: (entries: readonly { readonly isIntersecting: boolean }[]) => void) {}
    observe(): void {
      watchers.add((isIntersecting) => this.report([{ isIntersecting }]));
      this.report([{ isIntersecting: true }]);
    }
    disconnect(): void {}
  }
  vi.stubGlobal('IntersectionObserver', Watcher);
  return { look: (seen: boolean) => watchers.forEach((tell) => tell(seen)) };
}
const settled = async (): Promise<void> => void (await vi.waitFor(() => Promise.resolve()));

beforeEach(() => show(page));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('what the website says', () => {
  const sentences = [...page.matchAll(/value="(\w+)"(?: checked)? \/>([^<]+)</g)].map(([, sky, words]) => ({ sky, words }));

  test('every sentence to choose is one the island suggests itself', () => {
    const tried = new Set<string>();
    const suggested = new Set(['Hello?']);
    for (let i = 0; i < 30; i++) hintsFor(initialWorld, tried, () => 0).forEach((hint) => { suggested.add(hint); tried.add(hint); });
    expect(sentences).toHaveLength(9);
    sentences.forEach(({ words }) => expect(suggested).toContain(words));
  });

  test('every answer is one it really gives', () => {
    const program = ['src/mind/lines.ts', 'src/mind/moments.ts', 'src/app/conversation.ts'].map((file) => readFileSync(file, 'utf8')).join('\n');
    const answers = [...document.querySelectorAll('.said-by-mossback')].map((place) => place.textContent ?? '');
    expect(answers).toHaveLength(10);
    answers.forEach((answer) => expect(program).toContain(answer.replace(/^Avi\./, '{name}.')));
  });

  test('every sentence has its sky, and repeats what was chosen', () => {
    sentences.forEach(({ sky, words }) => expect(document.querySelector(`[data-sky="${sky}"] .said-by-visitor`)?.textContent).toBe(words));
  });

  test.each(PAGES)('%s finds every picture, film and page it points to', (name) => {
    const html = readFileSync(name, 'utf8');
    const inside = [...html.matchAll(/(?:src|srcset|href|poster)="(\/[^"]+)"/g)].map(([, path]) => path);
    expect(inside.length).toBeGreaterThan(0);
    inside.forEach((path) => expect(existsSync(`.${path}`) || existsSync(`public${path}`), path).toBe(true));
  });

  test.each(PAGES)('%s says what every picture shows', (name) => {
    const pictures = [...readFileSync(name, 'utf8').matchAll(/<img[^>]+>/g)].map(([tag]) => tag);
    pictures.forEach((tag) => expect(tag).toMatch(/alt="[^"]{10,}"/));
  });
});

describe('moving pictures', () => {
  test('stay still for somebody who asked their device for that, or who saves data', () => {
    expect(mayMove({ reduced: false, saving: false })).toBe(true);
    expect(mayMove({ reduced: true, saving: false })).toBe(false);
    expect(mayMove({ reduced: false, saving: true })).toBe(false);
  });

  test('stop and go on together', () => {
    const motion = new Motion(true);
    const heard: boolean[] = [];
    motion.listen((moving) => heard.push(moving));
    motion.toggle();
    motion.toggle();
    expect(heard).toEqual([false, true]);
    expect(motion.moving).toBe(true);
  });

  test('a film that is stopped before it could start was not refused', async () => {
    projector({ refuses: 'AbortError' });
    expect(await new Reel('a.mp4', { loops: true }).play()).toBe(true);
  });

  test('a film can be refused', async () => {
    projector({ refuses: 'NotAllowedError' });
    expect(await new Reel('a.mp4', { loops: true }).play()).toBe(false);
  });
});

describe('the first picture', () => {
  const FILMS = { wide: { waking: 'waking.mp4', resting: 'resting.mp4' }, tall: { waking: 'waking-tall.mp4', resting: 'resting-tall.mp4' } };
  const start = (motion: Motion, tall = false): Hero => {
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: tall }));
    const view = document.getElementById('hero-view');
    if (!view) throw new Error('The page has no first picture.');
    return new Hero(view, FILMS, motion);
  };

  test('wakes once, and then rests for as long as somebody watches', async () => {
    const { showing } = projector();
    eyes();
    start(new Motion(true));
    await settled();
    expect(showing()).toEqual(['waking.mp4']);
    document.querySelector('#hero-view video')?.dispatchEvent(new Event('ended'));
    await settled();
    expect(showing()).toContain('resting.mp4');
  });

  test('is an upright one on an upright screen', async () => {
    const { showing } = projector();
    eyes();
    start(new Motion(true), true);
    await settled();
    expect(showing()).toEqual(['waking-tall.mp4']);
  });

  test('stops when it is out of sight or when somebody asks for it, and goes on afterwards', async () => {
    const { showing } = projector();
    const { look } = eyes();
    const motion = new Motion(true);
    start(motion);
    await settled();
    look(false);
    expect(showing()).toEqual([]);
    look(true);
    await settled();
    expect(showing()).toEqual(['waking.mp4']);
    motion.toggle();
    expect(showing()).toEqual([]);
  });

  test('shows the island awake at once when nothing may move', async () => {
    const { showing } = projector();
    eyes();
    start(new Motion(false));
    await settled();
    expect(showing()).toEqual([]);
    expect(document.querySelectorAll<HTMLSourceElement>('#hero-view source')[1].media).toBe('all');
  });

  test('and also when the browser refuses to play', async () => {
    projector({ refuses: 'NotAllowedError' });
    eyes();
    start(new Motion(true));
    await vi.waitFor(() => expect(document.querySelectorAll<HTMLSourceElement>('#hero-view source')[1].media).toBe('all'));
  });
});

describe('the nine skies', () => {
  const FILMS = { hello: 'hello.mp4', snow: 'snow.mp4', sea: 'sea.mp4' };
  const start = (motion = new Motion(true)): HTMLFormElement => {
    const form = document.querySelector<HTMLFormElement>('#window');
    if (!form) throw new Error('The page has no window.');
    new Skies(form, FILMS, motion);
    return form;
  };
  const choose = (form: HTMLFormElement, sky: string): void => {
    const input = form.querySelector<HTMLInputElement>(`[value="${sky}"]`);
    if (!input) throw new Error(`There is no "${sky}" to choose.`);
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  test('one film at a time, fetched when its sentence is chosen', async () => {
    const { showing } = projector();
    eyes();
    const form = start();
    await settled();
    expect(showing()).toEqual(['hello.mp4']);
    choose(form, 'snow');
    await settled();
    expect(showing()).toEqual(['snow.mp4']);
    expect(form.querySelectorAll('video')).toHaveLength(2);
    choose(form, 'hello');
    expect(form.querySelectorAll('video'), 'a film that is here is not fetched twice').toHaveLength(2);
  });

  test('the answer is read out as a whole, and appears word by word', () => {
    projector();
    eyes();
    const form = start();
    choose(form, 'snow');
    expect(form.querySelector('[role=status]')?.textContent).toBe('Mossback says: Snow, then. Each one is different. I check.');
    const words = form.querySelector('[data-sky="snow"] .said-by-mossback');
    expect(words?.querySelectorAll('span')).toHaveLength(8);
    expect(words?.textContent?.trim()).toBe('Snow, then. Each one is different. I check.');
  });

  test('stay still when nothing may move, and answer all the same', async () => {
    const { showing } = projector();
    eyes();
    const form = start(new Motion(false));
    choose(form, 'sea');
    await settled();
    expect(showing()).toEqual([]);
    expect(form.querySelector('[role=status]')?.textContent).toContain('A deep breath');
  });
});

describe('the turtle under water', () => {
  const start = (motion: Motion): HTMLElement => {
    const view = document.getElementById('below');
    if (!view) throw new Error('The page has no sea.');
    drift(view, 'below.mp4', motion);
    return view;
  };

  test('swims for as long as somebody sees it', async () => {
    const { showing } = projector();
    const { look } = eyes();
    const view = start(new Motion(true));
    await settled();
    expect(showing()).toEqual(['below.mp4']);
    look(false);
    expect(showing()).toEqual([]);
    look(true);
    await settled();
    expect(showing()).toEqual(['below.mp4']);
    expect(view.querySelectorAll('video')).toHaveLength(1);
  });

  test('is not even fetched while nothing may move', async () => {
    const { showing } = projector();
    eyes();
    const motion = new Motion(false);
    const view = start(motion);
    expect(view.querySelector('video')).toBeNull();
    motion.toggle();
    await settled();
    expect(showing()).toEqual(['below.mp4']);
  });
});

describe('how to install it', () => {
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1';
  const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15';
  const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
  const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:145.0) Gecko/20100101 Firefox/145.0';

  test('names the right menu for every browser', () => {
    expect(installHelp({ agent: IPHONE, touchPoints: 5, installed: false })).toMatch(/Share.*Add to Home Screen/);
    expect(installHelp({ agent: MAC_SAFARI, touchPoints: 5, installed: false }), 'an iPad says it is a Mac').toMatch(/Add to Home Screen/);
    expect(installHelp({ agent: MAC_SAFARI, touchPoints: 0, installed: false })).toMatch(/File.*Add to Dock/);
    expect(installHelp({ agent: CHROME, touchPoints: 0, installed: false })).toMatch(/menu of your browser/);
    expect(installHelp({ agent: FIREFOX, touchPoints: 0, installed: false })).toMatch(/Chrome, Edge and Safari/);
    expect(installHelp({ agent: CHROME, touchPoints: 0, installed: true })).toBe('');
  });
});
