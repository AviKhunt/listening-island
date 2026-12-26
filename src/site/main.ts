import { h } from '../ui/dom';
import { drift } from './drift';
import { Hero } from './hero';
import { offerInstall } from './install';
import { mayMove, Motion } from './motion';
import { Skies } from './skies';
import below from '../../media/below.mp4';
import resting from '../../media/hero-resting.mp4';
import restingTall from '../../media/hero-resting-tall.mp4';
import waking from '../../media/hero-waking.mp4';
import wakingTall from '../../media/hero-waking-tall.mp4';

const HERO = { wide: { waking, resting }, tall: { waking: wakingTall, resting: restingTall } };
const SKIES = import.meta.glob<string>('../../media/skies/*.mp4', { eager: true, query: '?url', import: 'default' });
/** By the name of the sentence: "../../media/skies/snow.mp4" is what "snow" looks like. */
const films = Object.fromEntries(Object.entries(SKIES).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.mp4'.length), url]));

interface Connection {
  readonly saveData?: boolean;
}

function place<E extends HTMLElement>(id: string): E {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no "${id}".`);
  return found as E;
}

/** One button that stops every picture on the page, or lets them move again. */
function stopper(motion: Motion): HTMLButtonElement {
  const button = h('button', { class: 'quiet still', type: 'button', onclick: () => motion.toggle() });
  const name = (): void => void (button.textContent = motion.moving ? 'Stop the pictures' : 'Let the pictures move');
  motion.listen(name);
  name();
  return button;
}

/** Fetched on its own, because most visitors want to see the island first. */
async function openStoreroom(): Promise<void> {
  const { takeawayOn } = await import('./storefront');
  await takeawayOn({ all: place('take-all'), list: place('take-list') });
}

const { connection } = navigator as Navigator & { readonly connection?: Connection };
const motion = new Motion(mayMove({ reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, saving: connection?.saveData ?? false }));
new Hero(place('hero-view'), HERO, motion);
new Skies(place<HTMLFormElement>('window'), films, motion);
drift(place('below'), below, motion);
place('hero').append(stopper(motion));
offerInstall(place('install'), { agent: navigator.userAgent, touchPoints: navigator.maxTouchPoints, installed: matchMedia('(display-mode: standalone)').matches });
openStoreroom().catch((error: unknown) => console.error('The downloads could not be shown.', error));
