import { h, icon } from './dom';

const NAME = 'listening-island.jpg';
const KIND = 'image/jpeg';
const QUALITY = 0.92;
/** Long enough for a browser to have begun with the download. */
const KEPT_MS = 60_000;

/** What a device can do with a picture. */
export interface Ways {
  canShare(file: File): boolean;
  share(file: File): Promise<void>;
  save(file: File): void;
}

const byBrowser: Ways = {
  canShare: (file) => navigator.canShare?.({ files: [file] }) ?? false,
  share: (file) => navigator.share({ files: [file] }),
  save: (file) => {
    const address = URL.createObjectURL(file);
    h('a', { href: address, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(address), KEPT_MS);
  },
};

/** Shows a picture that has just been taken, and what can be done with it. */
export class PictureCard {
  readonly element: HTMLDialogElement;
  private readonly place = h('div', { class: 'picture-place' });
  private readonly note = h('p', { attrs: { role: 'status' } });
  private readonly save = h('button', { class: 'scute scute-main', type: 'button', onclick: () => this.keep() }, h('span', {}, 'Save the picture'));
  private readonly share = h('button', { class: 'quiet', type: 'button', hidden: true, onclick: () => void this.pass() }, 'Share it');
  private file: File | null = null;

  /** `closed` is called when it has been put away. */
  constructor(closed: () => void, private readonly ways: Ways = byBrowser) {
    const close = h('button', { class: 'opener', type: 'button', onclick: () => this.element.close(), attrs: { 'aria-label': 'Close' } }, icon('close'));
    this.element = h('dialog', { class: 'picture', attrs: { 'aria-label': 'Your picture' } }, close, this.place, h('div', { class: 'picture-choices' }, this.save, this.share), this.note);
    this.element.addEventListener('close', closed);
    this.element.addEventListener('click', (event) => event.target === this.element && this.element.close());
  }

  show(picture: HTMLCanvasElement, description: string): void {
    picture.setAttribute('role', 'img');
    picture.setAttribute('aria-label', description);
    this.place.replaceChildren(picture);
    this.file = null;
    this.share.hidden = true;
    this.save.disabled = true;
    this.note.textContent = 'It stays on your device until you share it.';
    this.element.showModal();
    picture.toBlob((blob) => {
      if (!blob) {
        this.note.textContent = 'This browser could not make a file of it. A screenshot works too.';
        return;
      }
      this.save.disabled = false;
      this.file = new File([blob], NAME, { type: KIND });
      this.share.hidden = !this.ways.canShare(this.file);
    }, KIND, QUALITY);
  }

  private keep(): void {
    if (!this.file) return;
    this.ways.save(this.file);
    this.note.textContent = 'It is in your downloads.';
  }

  private async pass(): Promise<void> {
    if (!this.file) return;
    try {
      await this.ways.share(this.file);
    } catch (error) {
      // Somebody who changes their mind knows that nothing was shared.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.note.textContent = 'Sharing did not work. Save the picture instead.';
    }
  }
}
