import '../../ui/style.css';
import '../../ui/practice.css';
import { forgetLost } from '../../app/abilities';
import { App } from '../../app/app';
import { browserShelf } from '../../app/keeping';
import { QUALITIES, type Quality } from '../../app/quality';
import { Strain } from '../../app/strain';
import type { News } from '../../app/website';
import { whyNoMind } from '../../shared/gpu';
import { h, nothingFocused, rest } from '../../ui/dom';
import { paint } from './moods';
import { besideTitle, readNow, roomBeside, type Box } from './room';

/** The places of the page that take part. */
export interface LivingPage {
  readonly behind: HTMLElement;
  readonly front: HTMLElement;
  readonly hero: HTMLElement;
  readonly lead: HTMLElement;
  readonly sayHello: HTMLButtonElement;
  /** Whether that was pressed before the island was here to listen. */
  saidHello(): boolean;
  readonly speak: HTMLButtonElement;
  /** What speaking out loud takes. */
  readonly price: HTMLElement;
  /** Sentences to choose from. */
  readonly sentences: HTMLFieldSetElement;
  readonly tell: HTMLFormElement;
  readonly known: HTMLElement;
  readonly memories: HTMLButtonElement;
  /** What it says to somebody who comes back. */
  readonly cameBack: HTMLElement;
  readonly film: HTMLVideoElement;
  /** Something may have been downloaded. */
  learned(): void;
}

const HELLO = 'Hello?';
/** Milliseconds between two looks at where the pointer is. It is an old turtle. */
const NOTICES_EVERY = 160;
/** Milliseconds after which it would otherwise look back from the film to the visitor. */
const WATCHES_FOR = 1400;
/** How far down the screen a text begins when the turtle looks over it. */
const LOOKS_OVER = 0.52;
const PRACTICE = { interview: 'Practice an interview', talk: 'Practice a talk' } as const;

const isQuality = (name: string | null): name is Quality['name'] => name !== null && name in QUALITIES;
const greeting = (name: string): string => `Welcome back, ${name}. It has gone back to sleep. Say hello.`;
const cameBack = (name: string): string => `${name}. You came back. I kept your place warm.`;
const count = (memories: number): string => (memories === 0 ? '' : `It remembers ${memories === 1 ? 'one thing' : `${memories} things`} about you.`);

/** Connects the page with the island that lies behind it. */
class Living {
  private news: News | null = null;
  private plates: readonly HTMLElement[] = [];
  private noticed = 0;
  /** The screen is too narrow for a turtle beside the text. */
  private isOverText = false;
  private watching: ReturnType<typeof setInterval> | undefined;
  private readonly app: App;
  private readonly root = document.documentElement;
  private readonly still = h('button', { class: 'quiet still', type: 'button', onclick: () => this.app.rest(!this.news?.resting) });
  private readonly sound = h('button', { class: 'quiet sounding', type: 'button', onclick: () => this.app.switchSound(!this.news?.sound) });
  /** Ends everything that the page has been connected with. */
  private readonly gone = new AbortController();

  constructor(private readonly page: LivingPage, options: Omit<ConstructorParameters<typeof App>[1], 'website' | 'headset' | 'practice'>) {
    this.app = new App(page.behind, { ...options, headset: false, practice: null, website: { front: page.front, top: './', changed: (news) => this.changed(news), learned: () => page.learned(), hasRoom: () => !this.isOverText } });
  }

  async start(): Promise<void> {
    const { app, page, root } = this;
    this.plates = [...document.querySelectorAll<HTMLElement>('.plate')];
    this.connect();
    this.makeRoom();
    page.price.hidden = app.megabytesToTalk === 0;
    const started = app.start();
    if (page.saidHello()) void app.say(HELLO);
    await started.catch((error: unknown) => {
      this.giveUp();
      throw error;
    });
    root.classList.add('is-here');
    // None of these could have done anything before.
    page.tell.hidden = page.speak.disabled = false;
    page.hero.append(h('div', { class: 'switches' }, this.sound, this.still));
  }

  /** Leaves the page as it was, because it has to get by with pictures. */
  private giveUp(): void {
    const { app, page, gone } = this;
    gone.abort();
    app.rest(true);
    document.querySelector('.askable')?.remove();
    [page.front, page.behind].forEach((place) => place.replaceChildren());
  }

  /** New abilities may have arrived through the list of downloads on the page. */
  learn(): void {
    this.app.learn();
  }

  private connect(): void {
    const { app, page } = this;
    const { signal } = this.gone;
    page.sayHello.addEventListener('click', () => void app.say(HELLO), { signal });
    page.speak.addEventListener('click', () => void app.listenTo(), { signal });
    page.memories.addEventListener('click', () => app.showMemories(), { signal });
    this.offerSentences();
    document.querySelectorAll<HTMLAnchorElement>('a[href*="practice="]').forEach((link) => link.addEventListener('click', (event) => this.practice(event, link), { signal }));
    page.tell.addEventListener('submit', (event) => {
      event.preventDefault();
      const loved = String(new FormData(page.tell).get('loved') ?? '').trim();
      if (!loved) return;
      page.tell.reset();
      // An on-screen keyboard would hide the answer.
      if (this.isOverText) rest(page.tell);
      this.ask(`I love ${loved}`, page.tell);
    }, { signal });
    page.film.addEventListener('play', () => this.watch(true), { signal });
    ['pause', 'ended'].forEach((over) => page.film.addEventListener(over, () => this.watch(false), { signal }));
    addEventListener('scroll', () => this.makeRoom(), { passive: true, signal });
    addEventListener('resize', () => this.makeRoom(), { signal });
    window.addEventListener('pointermove', (event) => this.notice(event), { passive: true, signal });
  }

  /** The same sentences as on the page with pictures. Here they are said, and not only chosen. */
  private offerSentences(): void {
    const { page } = this;
    const words = [...page.sentences.querySelectorAll('label')].map((label) => (label.textContent ?? '').trim());
    page.sentences.after(h('div', { class: 'askable', attrs: { role: 'group', 'aria-label': 'Say something to the turtle' } }, ...words.map((text) => h('button', { class: 'hint', type: 'button', onclick: (event) => this.ask(text, event.currentTarget as HTMLElement) }, text))));
  }

  /** Whoever asks for snow wants to see it, and on a phone the text they pressed it in lies in front of it. */
  private ask(text: string, pressed: HTMLElement): void {
    void this.app.say(text);
    const plate = pressed.closest('.plate');
    if (!plate || !this.isOverText) return;
    scrollBy({ top: plate.getBoundingClientRect().top - this.root.clientHeight * LOOKS_OVER, behavior: 'smooth' });
  }

  /** Everything needed for it is here already, so nobody has to leave the page. */
  private practice(event: MouseEvent, link: HTMLAnchorElement): void {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    void this.app.say(link.search.includes('talk') ? PRACTICE.talk : PRACTICE.interview);
  }

  /** It keeps quiet during the film, and watches it too. */
  private watch(on: boolean): void {
    clearInterval(this.watching);
    this.app.stepAside(on);
    if (!on) return;
    const look = (): void => {
      const { left, top, width, height } = this.page.film.getBoundingClientRect();
      this.app.showInterest(left + width / 2, top + height / 2);
    };
    look();
    this.watching = setInterval(look, WATCHES_FOR);
  }

  /** It follows the pointer with its eyes, wherever on the page that is. */
  private notice({ clientX, clientY, timeStamp, pointerType }: PointerEvent): void {
    if (pointerType !== 'mouse' || timeStamp - this.noticed < NOTICES_EVERY) return;
    this.noticed = timeStamp;
    this.app.showInterest(clientX, clientY);
  }

  /** Glides to where nothing is written. */
  private makeRoom(): void {
    const screen = { width: this.root.clientWidth, height: this.root.clientHeight };
    const boxes: readonly Box[] = this.plates.map((plate) => plate.getBoundingClientRect());
    const isAtTop = scrollY < screen.height * 0.4;
    const reading = isAtTop || this.news?.practicing ? null : readNow(boxes, screen);
    const room = roomBeside(reading === null ? null : boxes[reading]!, screen);
    const isAsleepAtTop = isAtTop && this.news?.state !== 'awake' && this.news?.state !== 'waking';
    this.app.leanTo(isAsleepAtTop ? besideTitle(screen) : room);
    const { style } = this.page.front;
    style.setProperty('--room-from', `${(room.from * 100).toFixed(1)}%`);
    style.setProperty('--room-to', `${((1 - room.to) * 100).toFixed(1)}%`);
    this.isOverText = reading !== null && room.to - room.from === 1;
    this.page.front.classList.toggle('is-over-text', this.isOverText);
  }

  private changed(news: News): void {
    const before = this.news;
    this.news = news;
    const { page, root } = this;
    root.dataset.state = news.state;
    root.classList.toggle('is-practicing', news.practicing);
    paint(root, news.mood);
    this.still.textContent = news.resting ? 'Let the island move' : 'Stop the movement';
    this.sound.textContent = news.sound ? 'Turn the sound off' : 'Turn the sound on';
    page.known.textContent = count(news.memories);
    page.memories.hidden = news.memories === 0;
    if (news.state === 'asleep' && news.name) page.lead.textContent = greeting(news.name);
    if (news.name) page.cameBack.textContent = cameBack(news.name);
    // It has asked for a name, and whoever pressed the button that woke it has nothing in their hands. By then the field is there.
    if (before?.state === 'waking' && news.state === 'awake') queueMicrotask(() => nothingFocused() && this.app.awaitAnswer());
    if (before?.state !== news.state || before.practicing !== news.practicing) {
      // While somebody practices, or once the title has gone, nothing invisible should catch the keyboard.
      const parts = [...document.querySelectorAll<HTMLElement>('main, .top, .foot')];
      // The link that was pressed goes away with the page, and the keyboard goes on where the answer goes.
      if (news.practicing && parts.some((part) => part.contains(document.activeElement))) queueMicrotask(() => this.app.awaitAnswer());
      parts.forEach((part) => (part.inert = news.practicing));
      page.hero.querySelectorAll<HTMLElement>('.hero-words, .hero-choices').forEach((part) => (part.inert = news.state !== 'asleep'));
      if (this.plates.length > 0) this.makeRoom();
    }
  }
}

/** Brings the island to life behind the page. Throws if this browser cannot draw it after all. */
export async function live(page: LivingPage): Promise<{ learn(): void }> {
  const shelf = browserShelf();
  const [mindBlocked] = await Promise.all([whyNoMind(), forgetLost(shelf)]);
  const wanted = new URLSearchParams(location.search).get('quality');
  const living = new Living(page, { quality: isQuality(wanted) ? wanted : null, strain: new Strain(browserShelf('sessionStorage')), mindBlocked });
  await living.start();
  return living;
}
