import type { Storeroom } from '../app/storeroom';
import { h, holdsFocus, rest } from '../ui/dom';
import { Downloads } from '../ui/downloads';
import { Chronicle } from '../ui/herald';
import { sureButton } from '../ui/sure';

export type Room = Pick<Storeroom, 'view' | 'megabytes' | 'share' | 'busy' | 'complete' | 'empty' | 'removable' | 'look' | 'fetch' | 'fetchAll' | 'clear'>;

export interface TakeawayPlaces {
  readonly all: HTMLElement;
  readonly list: HTMLElement;
}

/** One button for everything that can be downloaded, and a row for each part of it. */
export class Takeaway {
  private readonly label = h('span');
  private readonly button = h('button', { class: 'scute scute-main', type: 'button', onclick: () => this.fetchAll() }, this.label);
  private readonly open = h('a', { class: 'scute scute-main', attrs: { href: './play/' } }, h('span', {}, 'Open the island'));
  private readonly note = h('p', { attrs: { role: 'status' } });
  private readonly remove: HTMLButtonElement;
  private readonly news = new Chronicle('Downloads');
  private readonly downloads: Downloads;
  private readonly all: HTMLElement;

  /** `keep` asks the browser not to make room by throwing the downloads away. */
  constructor({ all, list }: TakeawayPlaces, private readonly room: Room, private readonly keep: () => Promise<unknown>) {
    this.downloads = new Downloads({ fetch: (name) => void room.fetch(name), tell: (text) => this.news.tell(text) });
    this.remove = sureButton('quiet', 'Delete the downloads', () => void room.clear(), (text) => this.news.tell(text));
    this.all = all;
    all.replaceChildren(this.button, this.open, this.note, this.remove);
    list.replaceChildren(this.downloads.element, this.news.element);
    this.refresh();
  }

  refresh(): void {
    const { room, button } = this;
    const { complete, busy, removable } = room;
    const failed = !busy && room.view().some(({ state }) => state === 'failed');
    this.downloads.show(room.view());
    this.label.textContent = this.nameFor(failed);
    this.show([[button, !complete], [this.open, complete], [this.remove, removable && !busy]]);
    button.style.setProperty('--level', busy ? String(room.share) : '0');
    button.setAttribute('aria-disabled', String(busy));
    this.say(complete ? 'Everything is here. The island opens without the internet now.' : failed ? 'Something did not arrive. Check your connection and the free space on this device, then try again.' : '');
  }

  /** Whoever had the keyboard on a control that goes away waits beside the ones that are left. */
  private show(controls: readonly (readonly [HTMLElement, boolean])[]): void {
    const inUse = controls.some(([control, shown]) => !shown && holdsFocus(control));
    controls.forEach(([control, shown]) => (control.hidden = !shown));
    if (inUse) rest(this.all);
  }

  private nameFor(failed: boolean): string {
    const { busy, share, megabytes, empty } = this.room;
    if (busy) return `Downloading, ${Math.floor(share * 100)} %`;
    // Without a connection nobody knows how large the island is.
    const size = megabytes ? `, ${megabytes} MB` : '';
    if (failed) return size ? `Try again${size} left` : 'Try again';
    return `Download ${empty ? 'everything' : 'the rest'}${size}`;
  }

  /** Only when it is new, or a screen reader would read it out again and again. */
  private say(text: string): void {
    if (this.note.textContent !== text) this.note.textContent = text;
  }

  private fetchAll(): void {
    if (this.room.busy) return;
    void this.keep();
    void this.room.fetchAll();
  }
}
