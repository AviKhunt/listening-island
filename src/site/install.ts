import { h } from '../ui/dom';

export interface Device {
  readonly agent: string;
  readonly touchPoints: number;
  /** Opened from its own icon already. */
  readonly installed: boolean;
}

/** Chrome and Edge offer to install a page, and let the page decide when to ask. */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

/** What to press to get an icon for the island, or nothing if there is one. */
export function installHelp({ agent, touchPoints, installed }: Device): string {
  if (installed) return '';
  if (/iPhone|iPad/.test(agent) || (/Macintosh.*Safari/.test(agent) && !/Chrome/.test(agent) && touchPoints > 1)) return 'To get an icon on your home screen, press Share and then Add to Home Screen.';
  if (/Macintosh.*Version\/.*Safari/.test(agent)) return 'To get an icon in your Dock, open the File menu of Safari and choose Add to Dock.';
  if (/Chrome/.test(agent)) return 'To get an icon for it, open the menu of your browser and choose to install the page.';
  return 'Chrome, Edge and Safari can also install it, so that it gets an icon of its own.';
}

/** Shows how to install the island. The help turns into a button where the browser allows it. */
export function offerInstall(place: HTMLElement, device: Device): void {
  const help = installHelp(device);
  if (help) place.replaceChildren(h('p', {}, help));
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    const button = h('button', { class: 'quiet', type: 'button', onclick: () => void (event as InstallOffer).prompt() }, 'Install it as an app');
    place.replaceChildren(button);
  });
  addEventListener('appinstalled', () => place.replaceChildren(h('p', { attrs: { role: 'status' } }, 'Listening Island is installed. You find it with your other apps.')));
}
