import { moodOf, type Mood } from '../audio/music';
import { h } from '../ui/dom';
import type { Overlay } from '../ui/overlay';
import type { World } from '../world/state';

/** What the website wants to know about the island that lies behind it. */
export interface News {
  readonly state: 'asleep' | 'waking' | 'awake';
  readonly mood: Mood | 'snow';
  /** What the visitor is called, if they ever said so. */
  readonly name: string | null;
  /** How many things are remembered about them. */
  readonly memories: number;
  /** Somebody is practicing or drawing, and the page should not be in the way. */
  readonly busy: boolean;
  readonly sound: boolean;
  readonly resting: boolean;
}

/** What the light is like there. Snow only makes a bright day brighter, and a night with snow is still a night. */
export function lightOf(world: World): News['mood'] {
  const mood = moodOf(world);
  return world.weather === 'snow' && (mood === 'dawn' || mood === 'day') ? 'snow' : mood;
}

/** The website, for an island that is not on a page of its own. */
export interface Website {
  /** In front of everything that the page says. The island itself goes behind it. */
  readonly front: HTMLElement;
  /** Where the files of the site begin, as seen from this page. */
  readonly top: string;
  changed(news: News): void;
  /** Something may have been downloaded, which the page has a list of. */
  learned(): void;
  /** Whether there is room for something that can wait, such as the offer of a download. */
  hasRoom(): boolean;
}

/** On a page of its own the island fills the page. Behind a website its words and buttons lie in front of what the page says. */
export function moveIn(root: HTMLElement, canvas: HTMLCanvasElement, overlay: Overlay, website: Website | null): void {
  if (!website) {
    root.replaceChildren(h('main', { class: 'sight' }, canvas, overlay.element));
    return;
  }
  root.replaceChildren(h('div', { class: 'sight' }, canvas));
  website.front.replaceChildren(h('div', { class: 'sight' }, overlay.element));
  // The page has a title and a greeting already.
  overlay.title.leave();
  overlay.title.element.remove();
}

/** A visitor of a website has less patience than one who came for the island, so waking up takes less time there. */
export const HURRY = 1.9;
