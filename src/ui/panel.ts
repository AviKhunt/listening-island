import type { VolumeName, Volumes } from '../audio/room';
import type { Book, Memory } from '../mind/memory';
import type { Message } from '../mind/persona';
import type { Fetchable } from '../shared/models';
import { h, holdsFocus, icon, rest } from './dom';
import { Downloads, type AbilityView } from './downloads';
import { fold } from './fold';
import { Chronicle } from './herald';
import { sureButton } from './sure';
import { Transcript } from './transcript';

const SWITCHES = { sound: 'Sound', captions: 'Captions', stillness: 'Less camera movement', buttons: 'Buttons for looking around', letters: 'Letter keys for moving' } as const;
export type SwitchName = keyof typeof SWITCHES;
/** Everything a visitor can set. */
export type Settings = Readonly<Record<SwitchName, boolean>> & Volumes;
const MOVING: readonly SwitchName[] = ['stillness', 'buttons', 'letters'];
const VOLUMES: readonly (readonly [VolumeName, string])[] = [['voice', 'Its voice'], ['music', 'Music'], ['world', 'Wind and weather']];

export interface PanelEvents {
  forget(id: string): void;
  forgetEverything(): void;
  forgetTalk(): void;
  fetch(name: Fetchable): void;
  flip(name: SwitchName, on: boolean): void;
  /** 0 is silent, 1 as loud as it gets. */
  tune(name: VolumeName, volume: number): void;
  enterVr(): void;
}

/** Opens beside the island, which would fall asleep again if somebody left it. */
const beside = (address: string, name: string): HTMLAnchorElement => h('a', { target: '_blank', rel: 'noopener', attrs: { href: address } }, name);

const sentence = (text: string): string => text[0].toUpperCase() + text.slice(1);
const howOften = (visits: number): string => (visits === 1 ? 'This is your first visit.' : `You have been here ${visits} times.`);

/** Everything that is not the world: what is remembered, what is downloaded, and how it should behave. */
export class Panel {
  readonly element: HTMLElement;
  readonly opener: HTMLButtonElement;
  private readonly dialog: HTMLDialogElement;
  private readonly memories = h('div', { class: 'memories', attrs: { role: 'group', 'aria-label': 'What it remembers' } });
  private readonly transcript: Transcript;
  private readonly downloads: Downloads;
  /** Whatever is outside an open dialog is out of reach for screen readers, so it brings its own. */
  private readonly news = new Chronicle('What has changed');
  private readonly headset: HTMLElement;

  constructor(private readonly events: PanelEvents, settings: Settings) {
    this.opener = h('button', { class: 'opener', type: 'button', onclick: () => this.open(), title: 'Memories and settings', attrs: { 'aria-label': 'Memories and settings', 'aria-haspopup': 'dialog' } }, icon('menu'));
    const close = h('button', { class: 'opener', type: 'button', onclick: () => this.dialog.close(), attrs: { 'aria-label': 'Close' } }, icon('close'));
    this.transcript = new Transcript({ forget: () => events.forgetTalk(), tell: (text) => this.news.tell(text) });
    this.downloads = new Downloads({ fetch: (name) => events.fetch(name), tell: (text) => this.news.tell(text) });
    this.headset = h('div', { hidden: true }, h('h2', {}, 'In a headset'), h('p', {}, 'Stand on the shell yourself. Point at the ground and pull the trigger to go there.'), h('button', { class: 'small', type: 'button', onclick: () => events.enterVr() }, 'Enter in VR'));
    this.dialog = h('dialog', { class: 'panel', attrs: { 'aria-label': 'Memories and settings' } },
      h('div', { class: 'panel-inner' },
        close,
        h('h2', {}, 'What it remembers'), this.memories,
        h('h2', {}, 'Sound and captions'), this.switch('sound', settings.sound), this.switch('captions', settings.captions),
        this.headset,
        h('div', { class: 'folds' },
          this.transcript.element,
          fold('Volume', ...VOLUMES.map(([name, label]) => this.slider(name, label, settings[name]))),
          fold('Moving and looking around',
            h('p', {}, 'Drag to look around. Press the ground to walk there, or a flower to hear what it remembers. The turtle likes to be stroked.'),
            ...MOVING.map((name) => this.switch(name, settings[name])),
            h('p', {}, 'With a keyboard, W, A, S and D or the arrow keys walk, and Shift hurries. Q and E turn, R and F look up and down. Escape leaves the text field.')),
          fold('Downloads', this.downloads.element),
          fold('About',
            h('p', {}, 'Made by Avi Khunt. The island, Mossback the turtle, the weather, the music and the voice are all made by code while you watch. There is no server: whatever you say stays in this browser.'),
            h('p', {}, beside('../', 'The website of Listening Island'), ' ', beside('../privacy/', 'Privacy policy')))),
        this.news.element,
      ),
    );
    this.dialog.addEventListener('click', (e) => e.target === this.dialog && this.dialog.close());
    this.element = h('div', { class: 'corner' }, this.opener, this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  open(): void {
    this.dialog.showModal();
  }

  close(): void {
    this.dialog.close();
  }

  offerVr(): void {
    this.headset.hidden = false;
  }

  showBook(book: Book): void {
    const inUse = holdsFocus(this.memories);
    this.memories.replaceChildren(...this.pagesOf(book));
    if (inUse) rest(this.memories);
  }

  showTalk(history: readonly Message[]): void {
    this.transcript.show(history);
  }

  showAbilities(all: readonly AbilityView[]): void {
    this.downloads.show(all);
  }

  private pagesOf({ memories, name, visits }: Book): readonly Node[] {
    const empty = !name && memories.length === 0;
    return [
      ...(empty ? [h('p', {}, 'Nothing yet. Tell it something about yourself, such as where you grew up, and a flower will grow where you stand.')] : []),
      ...(name ? [h('p', {}, 'You are called ', h('bdi', {}, name), '.')] : []),
      ...(visits > 0 ? [h('p', {}, howOften(visits))] : []),
      ...(memories.length > 0 ? [h('ul', {}, ...memories.map((memory) => this.pageOf(memory)))] : []),
      ...(empty && visits === 0 ? [] : [sureButton('small', 'Forget everything', () => this.events.forgetEverything(), (text) => this.news.tell(text))]),
    ];
  }

  private pageOf({ id, kind, text }: Memory): HTMLLIElement {
    const forget = h('button', { class: 'small', type: 'button', onclick: () => this.events.forget(id), attrs: { 'aria-label': `Forget that ${text}` } }, 'Forget');
    return h('li', { class: `memory memory-${kind}` }, h('span', {}, `${sentence(text)}.`), forget);
  }

  private slider(name: VolumeName, label: string, volume: number): HTMLLabelElement {
    const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(volume * 100)) });
    const show = (): void => {
      input.style.setProperty('--level', `${input.value}%`);
      input.setAttribute('aria-valuetext', `${input.value} %`);
    };
    input.addEventListener('input', () => {
      show();
      this.events.tune(name, Number(input.value) / 100);
    });
    show();
    return h('label', { class: 'volume' }, h('span', {}, label), input);
  }

  private switch(name: SwitchName, on: boolean): HTMLLabelElement {
    const box = h('input', { type: 'checkbox', checked: on, attrs: { role: 'switch' }, onchange: () => this.events.flip(name, box.checked) });
    return h('label', { class: 'switch' }, h('span', {}, SWITCHES[name]), box);
  }
}
