import { moodOf, type Mood } from '../audio/music';
import type { World } from '../world/state';

/** What the website wants to know about the island that lies behind it. */
export interface News {
  readonly state: 'asleep' | 'waking' | 'awake';
  readonly mood: Mood | 'snow';
  /** What the visitor is called, if they ever said so. */
  readonly name: string | null;
  /** How many things are remembered about them. */
  readonly memories: number;
  /** Somebody is practicing, and the page should not be in the way. */
  readonly practicing: boolean;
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

/** A visitor of a website has less patience than one who came for the island, so waking up takes less time there. */
export const HURRY = 1.9;
