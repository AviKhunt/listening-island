// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { emptyBook, learn } from '../src/mind/memory';
import { MODELS } from '../src/shared/models';
import { Captions, SONG } from '../src/ui/captions';
import { h } from '../src/ui/dom';
import { Herald } from '../src/ui/herald';
import { Notice } from '../src/ui/notice';
import { Overlay, type OverlayEvents } from '../src/ui/overlay';
import type { AbilityView } from '../src/ui/downloads';
import { TalkBar } from '../src/ui/talk';
import { Title } from '../src/ui/title';

const button = (root: HTMLElement, label: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === label);
  if (!found) throw new Error(`There is no button called "${label}".`);
  return found;
};
const shows = (notice: Notice): string => (notice.element.inert ? '' : (notice.element.textContent ?? ''));
/** What a screen reader would read out, in order. */
const toldIn = (place: HTMLElement, role: 'log' | 'alert' = 'log'): string[] => [...place.querySelectorAll(`[role=${role}] p`)].map((p) => p.textContent ?? '');
const toldBy = (herald: Herald, role: 'log' | 'alert' = 'log'): string[] => toldIn(herald.element, role);
const noticeWith = (herald = new Herald()): Notice => new Notice(herald);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('what a visitor says can never become markup', () => {
  const element = h('p', {}, '<img src=x onerror=alert(1)>');
  expect(element.children).toHaveLength(0);
  expect(element.textContent).toBe('<img src=x onerror=alert(1)>');
});

describe('news for screen readers', () => {
  test('comes one thing after another, and the oldest makes room', () => {
    const herald = new Herald();
    Array.from({ length: 9 }, (_, i) => herald.tell(`Thing ${i}.`));
    expect(toldBy(herald).at(-1)).toBe('Thing 8.');
    expect(toldBy(herald).length).toBeLessThan(9);
  });

  test('an alarm goes off a moment after its bell is hung, or nobody would hear it', () => {
    const herald = new Herald();
    herald.warn('Look out.');
    expect(toldBy(herald, 'alert')).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(toldBy(herald, 'alert')).toEqual(['Look out.']);
  });

  test('can be wiped away', () => {
    const herald = new Herald();
    herald.tell('You said: my name is Avi.');
    herald.clear();
    expect(herald.element.textContent).toBe('');
  });
});

describe('notices', () => {
  test('says which offers can wait until there is room for them', () => {
    const notice = new Notice({ tell: vi.fn(), warn: vi.fn() });
    const act = vi.fn();
    notice.offer('It could speak.', { label: 'Download voice', act }, 40, true);
    expect(notice.element.classList.contains('can-wait')).toBe(true);
    notice.offer('Drawing has stopped.', { label: 'Reload', act }, 40);
    expect(notice.element.classList.contains('can-wait')).toBe(false);
  });

  test('a message goes away by itself', () => {
    const notice = noticeWith();
    notice.show('Saved nothing.', 5);
    expect(shows(notice)).toBe('Saved nothing.');
    expect(notice.waiting).toBe(false);
    vi.advanceTimersByTime(5100);
    expect(shows(notice)).toBe('');
  });

  test('an offer waits for an answer, then does what it says', () => {
    const notice = noticeWith();
    const act = vi.fn();
    notice.offer('It could speak.', { label: 'Download voice', act }, 40);
    expect(notice.waiting).toBe(true);
    button(notice.element, 'Download voice').click();
    expect(act).toHaveBeenCalledTimes(1);
    expect(notice.waiting).toBe(false);
  });

  test('turning an offer down does nothing but close it', () => {
    const notice = noticeWith();
    const act = vi.fn();
    notice.offer('It could speak.', { label: 'Download voice', act }, 40);
    button(notice.element, 'Not now').click();
    expect(act).not.toHaveBeenCalled();
    expect(shows(notice)).toBe('');
  });

  test('an offer can be taken back, but takes nothing else with it', () => {
    const notice = noticeWith();
    const withdraw = notice.offer('Drawing has stopped.', { label: 'Reload', act: vi.fn() }, 40);
    withdraw();
    expect(shows(notice)).toBe('');
    const late = notice.offer('Drawing has stopped.', { label: 'Reload', act: vi.fn() }, 40);
    notice.help();
    late();
    expect(shows(notice)).toContain('988');
  });

  test('are read out as well as shown', () => {
    const herald = new Herald();
    const notice = noticeWith(herald);
    notice.show('Saved nothing.');
    notice.offer('It could speak.', { label: 'Download voice', act: vi.fn() }, 40);
    expect(toldBy(herald)).toEqual(['Saved nothing.', 'It could speak. You can choose “Download voice” or “Not now”.']);
  });

  test('where to find help is read out before anything else', () => {
    const herald = new Herald();
    const notice = noticeWith(herald);
    expect(notice.helping).toBe(false);
    notice.help();
    notice.help();
    vi.advanceTimersByTime(200);
    expect(notice.helping).toBe(true);
    expect(toldBy(herald, 'alert').join()).toMatch(/911.*988.*findahelpline\.com/);
    notice.hide();
    expect(notice.helping).toBe(false);
  });

  test('what is read out is what stands there, and each number can be called from it', () => {
    const herald = new Herald();
    const notice = noticeWith(herald);
    notice.help();
    vi.advanceTimersByTime(200);
    expect(notice.element.querySelector('p')?.textContent).toBe(toldBy(herald, 'alert').join());
    expect([...notice.element.querySelectorAll('a')].map(({ href }) => href.replace(/\/$/, ''))).toEqual(['tel:911', 'tel:988', 'https://findahelpline.com']);
  });

  test('nothing replaces the numbers for help until they are closed', () => {
    const notice = noticeWith();
    notice.help();
    notice.offer('It could speak.', { label: 'Download voice', act: vi.fn() }, 40);
    notice.show('Something else.');
    vi.advanceTimersByTime(600_000);
    expect(shows(notice)).toContain('988');
    expect(notice.waiting).toBe(true);
    button(notice.element, 'Close').click();
    notice.show('Something else.');
    expect(shows(notice)).toBe('Something else.');
  });
});

describe('the bar for talking', () => {
  const bar = () => {
    const events = { send: vi.fn(), toggleMicrophone: vi.fn(), play: vi.fn() };
    const herald = new Herald();
    const talk = new TalkBar(events, herald);
    document.body.replaceChildren(talk.element);
    const [field, form] = [talk.element.querySelector('input'), talk.element.querySelector('form')];
    if (!field || !form) throw new Error('The bar has no field.');
    const send = (text: string): void => {
      field.value = text;
      form.dispatchEvent(new Event('submit', { cancelable: true }));
    };
    return { talk, events, field, send, herald };
  };

  test('sends what was typed, then makes room for more', () => {
    const { talk, events, field, send } = bar();
    send('  make it snow ');
    expect(events.send).toHaveBeenCalledExactlyOnceWith('make it snow');
    expect(field.value).toBe('');
    expect(talk.composing).toBe(false);
    send('   ');
    expect(events.send).toHaveBeenCalledTimes(1);
  });

  test('a suggestion counts as saying it', () => {
    const { talk, events } = bar();
    talk.setHints(['Call the whale', 'Sing to me']);
    button(talk.element, 'Sing to me').click();
    expect(events.send).toHaveBeenCalledWith('Sing to me');
  });

  test('drawing and pictures have buttons of their own, which are only there when somebody has time for them', () => {
    const { talk, events } = bar();
    const games = talk.element.querySelector<HTMLElement>('[aria-label="Draw or take a picture"]')!;
    expect(games.hidden).toBe(true);
    talk.setHints(['Call the whale', 'Sing to me', 'Make it snow'], true);
    expect(games.hidden).toBe(false);
    expect(talk.element.querySelectorAll('.hints button'), 'not too much at once').toHaveLength(2);
    button(games, 'Draw').click();
    button(games, 'Picture').click();
    expect(events.play.mock.calls).toEqual([['draw'], ['picture']]);
    expect(events.send, 'nobody has said anything').not.toHaveBeenCalled();
    talk.setHints(['I would rather not say']);
    expect(games.hidden).toBe(true);
  });

  test('someone at the keyboard keeps their place when the suggestion they chose goes away', () => {
    const { talk } = bar();
    talk.setHints(['Call the whale', 'Sing to me']);
    button(talk.element, 'Sing to me').focus();
    talk.setHints([]);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Things to try');
    talk.setHints(['Take me home']);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Things to try');
  });

  test('Escape puts the field down, so that the keys move you again', () => {
    const { field } = bar();
    field.focus();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement).not.toBe(field);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Things to try');
  });

  test('suggestions never take the keyboard away from somebody who is typing', () => {
    const { talk, field } = bar();
    talk.setHints(['Call the whale']);
    field.focus();
    talk.setHints([]);
    expect(document.activeElement).toBe(field);
  });

  test('the microphone button keeps its name, and says whether it is on', () => {
    const { talk, events, field } = bar();
    const microphone = button(talk.element, 'Microphone');
    microphone.click();
    expect(events.toggleMicrophone).toHaveBeenCalled();
    talk.setEar('learning', 0.4);
    expect(field.placeholder).toContain('40%');
    talk.setEar('listening', 1);
    expect(microphone.getAttribute('aria-pressed')).toBe('true');
    talk.setEar('off', 1);
    expect(microphone.getAttribute('aria-pressed')).toBe('false');
    expect(microphone.getAttribute('aria-label')).toBe('Microphone');
  });

  test('says once when it starts to learn and once when it can hear, not at every breath', () => {
    const { talk, herald } = bar();
    [0.1, 0.4, 0.9].forEach((learned) => talk.setEar('learning', learned));
    (['listening', 'hearing', 'listening', 'covered', 'listening'] as const).forEach((state) => talk.setEar(state, 1));
    expect(toldBy(herald)).toHaveLength(2);
    expect(toldBy(herald)[0]).toMatch(/type/i);
    expect(toldBy(herald)[1]).toMatch(/listening/i);
  });
});

describe('captions', () => {
  test('appear word by word, while screen readers get the whole sentence', () => {
    const captions = new Captions();
    captions.say('I am mostly moss.');
    const delays = [...captions.element.querySelectorAll('span')].map((s) => parseFloat(s.style.animationDelay));
    expect(delays).toHaveLength(4);
    expect(delays.every((d, i) => i === 0 || d > delays[i - 1])).toBe(true);
    expect(toldIn(captions.element)).toEqual(['I am mostly moss.']);
  });

  test('screen readers can go back over the last few sentences', () => {
    const captions = new Captions();
    ['I am old.', 'I am also green.', 'Mostly green.'].forEach((sentence) => captions.say(sentence));
    expect(toldIn(captions.element)).toEqual(['I am old.', 'I am also green.', 'Mostly green.']);
    Array.from({ length: 20 }, (_, i) => captions.say(`Sentence ${i}.`));
    expect(toldIn(captions.element).length).toBeLessThan(10);
  });

  test('switched off, they are neither shown nor read out over the voice', () => {
    const captions = new Captions();
    const log = captions.element.querySelector<HTMLElement>('[role=log]');
    captions.setVisible(false);
    expect(log?.hidden).toBe(true);
    captions.setVisible(true);
    expect(log?.hidden).toBe(false);
  });

  test('a song is described, and the notes round it are only for looking at', () => {
    const captions = new Captions();
    captions.say(SONG);
    expect(captions.element.querySelector('.said-by-mossback')?.textContent).toMatch(/♪.*song.*♪/);
    expect(toldIn(captions.element).join()).toMatch(/song/);
    expect(toldIn(captions.element).join()).not.toContain('♪');
  });

  test('can be wiped away', () => {
    const captions = new Captions();
    captions.hear('My name is Avi.');
    captions.say('Avi. A good name.');
    captions.clear();
    expect(captions.element.textContent).toBe('');
  });

  test('linger for a moment after the last word, unless there is more to say', () => {
    const captions = new Captions();
    const words = captions.element.querySelector('.said-by-mossback');
    captions.say('One.');
    captions.settle();
    captions.say('Two.');
    vi.advanceTimersByTime(10_000);
    expect(words?.classList.contains('is-fading')).toBe(false);
    captions.settle();
    vi.advanceTimersByTime(10_000);
    expect(words?.classList.contains('is-fading')).toBe(true);
  });
});

describe('the title', () => {
  const choices = { speak: vi.fn(), type: vi.fn(), enterVr: vi.fn() };

  test('says what will be downloaded before anything is', () => {
    expect(new Title(choices, { name: null, megabytes: 133 }).element.textContent).toContain('133 MB');
    expect(new Title(choices, { name: null, megabytes: 0 }).element.textContent).not.toContain('MB');
  });

  test('takes over from the page without a word changing', () => {
    const megabytes = MODELS.voice.megabytes + MODELS.hearing.megabytes + MODELS.instinct.megabytes;
    const said = (place: ParentNode): (string | undefined)[] => ['h1', '.title-lead', '.scute', '.quiet', '.title-choices ~ .title-note'].map((part) => place.querySelector(part)?.textContent?.trim());
    const page = new DOMParser().parseFromString(readFileSync('play/index.html', 'utf8'), 'text/html');
    const { element } = new Title(choices, { name: null, megabytes });
    expect(said(element)).toEqual(expect.arrayContaining(['Listening Island']));
    expect(said(page)).toEqual(said(element));
  });

  test('knows a friend', () => {
    const title = new Title(choices, { name: 'Avi', megabytes: 0 });
    expect(title.element.textContent).toContain('Avi');
    title.greet(null);
    expect(title.element.textContent).not.toContain('Avi');
    title.greet('Maya');
    expect(title.open).toBe(true);
    title.leave();
    expect(title.open).toBe(false);
    expect(title.element.textContent).toContain('Maya');
  });

  test('tells whoever came to practice what will happen, by name or not', () => {
    const title = new Title(choices, { name: null, megabytes: 0, practice: true });
    title.greet('Maya');
    expect(title.element.textContent).toContain('practice out loud');
  });

  test('explains a problem and lets them try again', () => {
    const title = new Title(choices, { name: null, megabytes: 0 });
    title.listening();
    title.explain('No microphone was found.');
    expect(title.element.classList.contains('is-listening')).toBe(false);
    expect(title.element.querySelector('[role=status]')?.textContent).toBe('No microphone was found.');
    button(title.element, 'Say hello').click();
    expect(choices.speak).toHaveBeenCalled();
  });
});

describe('memories and settings', () => {
  const overlay = () => {
    const panel = { forget: vi.fn(), forgetEverything: vi.fn(), forgetTalk: vi.fn(), fetch: vi.fn(), flip: vi.fn(), tune: vi.fn(), enterVr: vi.fn() };
    const turn = vi.fn();
    const events: OverlayEvents = { title: { speak: vi.fn(), type: vi.fn(), enterVr: vi.fn() }, talk: { send: vi.fn(), toggleMicrophone: vi.fn(), play: vi.fn() }, panel, turn };
    const whole = new Overlay(events, { name: null, megabytes: 133 }, { sound: true, voice: 1, music: 0.4, world: 1, captions: true, stillness: false, buttons: false, letters: true });
    document.body.replaceChildren(whole.element);
    return { panel, whole, turn, root: whole.panel.element };
  };
  const ability = (over: Partial<AbilityView>): AbilityView => ({ name: 'voice', title: 'Speak in words', detail: '42 MB.', state: 'off', progress: 0, blocked: null, ...over });

  test('shows what most people look for, and folds the rest away under a name', () => {
    const { root } = overlay();
    const nameOf = (input: HTMLInputElement): string => input.closest('label')!.textContent!.trim();
    const inputs = [...root.querySelectorAll('input')];
    const [folded, inSight] = [inputs.filter((input) => input.closest('details')), inputs.filter((input) => !input.closest('details'))];
    expect(inSight.map(nameOf)).toEqual(['Sound', 'Captions']);
    expect(folded.map(nameOf)).toContain('Less camera movement');
    const folds = [...root.querySelectorAll('details')];
    expect(folds.map((fold) => fold.querySelector('summary')!.textContent)).toEqual(['What you talked about', 'Volume', 'Moving and looking around', 'Downloads', 'About']);
    expect(folds.some(({ open }) => open)).toBe(false);
  });

  test('says how to begin when nothing is remembered', () => {
    const { whole, root } = overlay();
    whole.panel.showBook(emptyBook);
    expect(root.textContent).toContain('Nothing yet.');
    expect(root.textContent).not.toMatch(/visit|Forget everything/);
  });

  test('says how often they came, which can be forgotten like everything else', () => {
    const { panel, whole, root } = overlay();
    whole.panel.showBook({ ...emptyBook, visits: 1 });
    expect(root.textContent).toMatch(/Nothing yet\..*This is your first visit\./);
    whole.panel.showBook({ ...emptyBook, visits: 4 });
    expect(root.textContent).toContain('You have been here 4 times.');
    button(root, 'Forget everything').click();
    button(root, 'Press again to forget everything').click();
    expect(panel.forgetEverything).toHaveBeenCalledOnce();
  });

  test('lists what is remembered, and forgets one thing when asked', () => {
    const { panel, whole, root } = overlay();
    const { book } = learn({ ...emptyBook, name: 'Avi' }, 'I love thunderstorms', 0);
    whole.panel.showBook(book);
    expect(root.textContent).toContain('You are called Avi.');
    button(root, 'Forget that you love thunderstorms').click();
    expect(panel.forget).toHaveBeenCalledWith(book.memories[0].id);
  });

  test('asks once more before forgetting everything', () => {
    const { panel, whole, root } = overlay();
    whole.panel.showBook({ ...emptyBook, name: 'Avi' });
    button(root, 'Forget everything').click();
    expect(panel.forgetEverything).not.toHaveBeenCalled();
    button(root, 'Press again to forget everything').click();
    expect(panel.forgetEverything).toHaveBeenCalledTimes(1);
  });

  test('shows what can be downloaded, how far along it is, and why not', () => {
    const { panel, whole, root } = overlay();
    whole.panel.showAbilities([ability({})]);
    button(root, 'Download: Speak in words').click();
    expect(panel.fetch).toHaveBeenCalledWith('voice');
    whole.panel.showAbilities([ability({ state: 'loading', progress: 0.5 })]);
    expect(root.querySelector('progress')?.getAttribute('aria-label')).toBe('Downloading: Speak in words');
    expect(root.querySelector('progress')?.value).toBe(0.5);
    whole.panel.showAbilities([ability({ state: 'failed' })]);
    expect(button(root, 'Try again: Speak in words')).toBeTruthy();
    whole.panel.showAbilities([ability({ state: 'ready' })]);
    expect(root.textContent).toContain('Ready');
    whole.panel.showAbilities([ability({ blocked: 'Needs a computer.' })]);
    expect(root.textContent).toContain('Needs a computer.');
  });

  test('a download moves its bar without disturbing anything else, and says when it is done', () => {
    const { whole, root } = overlay();
    whole.panel.showAbilities([ability({}), ability({ name: 'hearing', title: 'Hear you' })]);
    expect(toldIn(root)).toEqual([]);
    button(root, 'Download: Speak in words').focus();
    whole.panel.showAbilities([ability({ state: 'loading', progress: 0.01 }), ability({ name: 'hearing', title: 'Hear you' })]);
    const [bar, other] = [root.querySelector('progress'), button(root, 'Download: Hear you')];
    expect(document.activeElement?.contains(bar)).toBe(true);
    other.focus();
    whole.panel.showAbilities([ability({ state: 'loading', progress: 0.02 }), ability({ name: 'hearing', title: 'Hear you' })]);
    expect(root.querySelector('progress')).toBe(bar);
    expect(bar?.value).toBe(0.02);
    expect(document.activeElement).toBe(other);
    whole.panel.showAbilities([ability({ state: 'ready', progress: 1 }), ability({ name: 'hearing', title: 'Hear you', state: 'failed' })]);
    expect(toldIn(root).slice(-2)).toEqual(['Speak in words: ready.', 'Hear you: the download failed. You can try again.']);
  });

  test('forgetting by keyboard leaves the keyboard among the memories', () => {
    const { whole, root } = overlay();
    const { book } = learn({ ...emptyBook, name: 'Avi' }, 'I love thunderstorms', 0);
    whole.panel.showBook(book);
    button(root, 'Forget that you love thunderstorms').focus();
    whole.panel.showBook({ ...book, memories: [] });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('What it remembers');
  });

  test('being asked twice is also heard, because nothing outside an open dialog is', () => {
    const { whole, root } = overlay();
    whole.panel.showBook({ ...emptyBook, name: 'Avi' });
    button(root, 'Forget everything').click();
    expect(toldIn(root)).toEqual(['Press again to forget everything.']);
  });

  test('buttons for looking around are there for whoever wants them', () => {
    const { whole, turn } = overlay();
    const pad = whole.element.querySelector<HTMLElement>('[aria-label="Look around"]');
    expect(pad?.hidden).toBe(true);
    whole.showButtons(true);
    expect(pad?.hidden).toBe(false);
    const turns = ['Turn left', 'Turn right', 'Look up', 'Look down'].map((label) => {
      button(whole.element, label).click();
      return turn.mock.lastCall;
    });
    expect(turns).toEqual([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  });

  const control = (root: HTMLElement, label: string): HTMLInputElement => {
    const input = [...root.querySelectorAll('label')].find((l) => l.textContent === label)?.querySelector('input');
    if (!input) throw new Error(`There is no "${label}" to set.`);
    return input;
  };

  test('switches do what they say', () => {
    const { panel, root } = overlay();
    control(root, 'Captions').click();
    expect(panel.flip).toHaveBeenCalledWith('captions', false);
  });

  test('every kind of sound has a volume, which starts where it was left', () => {
    const { panel, root } = overlay();
    const music = control(root, 'Music');
    expect(music.value).toBe('40');
    expect(music.getAttribute('aria-valuetext')).toBe('40 %');
    music.value = '75';
    music.dispatchEvent(new Event('input'));
    expect(panel.tune).toHaveBeenCalledWith('music', 0.75);
    expect(music.style.getPropertyValue('--level')).toBe('75%');
    expect(['Its voice', 'Wind and weather'].map((label) => control(root, label).value)).toEqual(['100', '100']);
  });

  test('the conversation can be read again, with who said what', () => {
    const { whole, root } = overlay();
    whole.panel.showTalk([]);
    expect(root.textContent).toContain('Nothing has been said yet.');
    whole.panel.showTalk([{ role: 'user', content: '<b>Hello?</b>' }, { role: 'assistant', content: 'Hello, little one.' }]);
    expect([...root.querySelectorAll('.lines li')].map((line) => line.textContent)).toEqual(['You: <b>Hello?</b>', 'Turtle: Hello, little one.']);
  });

  test('the conversation can be forgotten on its own, after asking once more', () => {
    const { panel, whole, root } = overlay();
    whole.panel.showTalk([{ role: 'user', content: 'Hello?' }]);
    button(root, 'Forget this conversation').click();
    expect(panel.forgetTalk).not.toHaveBeenCalled();
    button(root, 'Press again to forget this conversation').click();
    expect(panel.forgetTalk).toHaveBeenCalledOnce();
  });

  test('a question that nobody answers is taken back', () => {
    const { panel, whole, root } = overlay();
    whole.panel.showBook({ ...emptyBook, name: 'Avi' });
    button(root, 'Forget everything').click();
    button(root, 'Press again to forget everything').dispatchEvent(new Event('blur'));
    button(root, 'Forget everything').click();
    expect(panel.forgetEverything).not.toHaveBeenCalled();
  });

  test('pressing somewhere else takes the question back as well, because not every browser moves the keyboard to a button that is pressed', () => {
    const { panel, whole, root } = overlay();
    whole.panel.showBook({ ...emptyBook, name: 'Avi' });
    button(root, 'Forget everything').click();
    expect(document.activeElement).toBe(button(root, 'Press again to forget everything'));
    button(root, 'Press again to forget everything').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(button(root, 'Press again to forget everything'), 'the button itself is not somewhere else').toBeTruthy();
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    button(root, 'Press again to forget everything').dispatchEvent(press);
    expect(press.defaultPrevented, 'or Safari would take the keyboard away from it before the second press counts').toBe(true);
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    button(root, 'Forget everything').click();
    expect(panel.forgetEverything).not.toHaveBeenCalled();
  });

  test('the bar for talking cannot be reached before Mossback is awake', () => {
    const { whole } = overlay();
    const front = whole.element.querySelector<HTMLElement>('.stage-front');
    expect(front?.inert).toBe(true);
    whole.showTalk(true);
    expect(front?.inert).toBe(false);
  });

  test('whoever woke it with the keyboard has the keyboard again when it is awake', () => {
    const { whole } = overlay();
    const field = whole.element.querySelector<HTMLElement>('.talk input');
    button(whole.element, 'Say hello').focus();
    whole.showTalk(false);
    whole.title.leave();
    (document.activeElement as HTMLElement).blur();
    whole.showTalk(true);
    expect(document.activeElement).toBe(field);
  });

  test('nobody else has the keyboard pushed at them', () => {
    const { whole } = overlay();
    whole.showTalk(false);
    whole.title.leave();
    whole.showTalk(true);
    expect(document.activeElement).toBe(document.body);
  });

  test('closing a message gives the keyboard back to whatever comes next', () => {
    const { whole } = overlay();
    whole.notice.help();
    button(whole.notice.element, 'Close').focus();
    button(whole.notice.element, 'Close').click();
    expect(document.activeElement).toBe(button(whole.element, 'Say hello'));
    whole.showTalk(true);
    whole.title.leave();
    whole.notice.offer('It could speak.', { label: 'Download voice', act: vi.fn() }, 40);
    button(whole.notice.element, 'Not now').focus();
    vi.advanceTimersByTime(41_000);
    expect(document.activeElement).toBe(whole.element.querySelector('.talk input'));
  });

  test('a headset is only mentioned when there is one', () => {
    const { panel, whole } = overlay();
    const [onTitle, inPanel] = [...whole.element.querySelectorAll('button')].filter((b) => b.textContent === 'Enter in VR');
    expect(onTitle.hidden && inPanel.parentElement?.hidden).toBe(true);
    whole.offerVr();
    expect(onTitle.hidden || inPanel.parentElement?.hidden).toBe(false);
    inPanel.click();
    expect(panel.enterVr).toHaveBeenCalled();
  });
});
