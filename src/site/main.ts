import './living/living.css';
import { h } from '../ui/dom';
import { drift } from './drift';
import { Hero } from './hero';
import { canLive, nameOfGpu, type LivingFacts } from './living/able';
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
async function openStoreroom(arrived: () => void): Promise<() => void> {
  const { takeawayOn } = await import('./storefront');
  return takeawayOn({ all: place('take-all'), list: place('take-list') }, arrived);
}

/** The page with its pictures and films, for every device that cannot draw the island, and for everybody who wants it calm. */
function showPictures(motion: Motion): void {
  new Hero(place('hero-view'), HERO, motion);
  new Skies(place<HTMLFormElement>('window'), films, motion);
  drift(place('below'), below, motion);
  place('hero').append(stopper(motion));
}

const LIVING = 'is-living';

/** Lays the page out for the island before it is there, so that nothing jumps when it comes. */
function makeWay(on: boolean): void {
  document.documentElement.classList.toggle(LIVING, on);
  place('hello').hidden = !on;
  document.querySelectorAll<HTMLElement>('.alone').forEach((link) => (link.hidden = !on));
}

/** The island itself, behind everything that is written here. */
async function bringToLife(learned: () => void): Promise<() => void> {
  makeWay(true);
  const sayHello = place<HTMLButtonElement>('say-hello');
  let saidHello = false;
  const early = (): void => void (saidHello = true);
  sayHello.addEventListener('click', early);
  const { live } = await import('./living/living');
  const living = await live({
    behind: place('behind'), front: place('front'), hero: place('hero'), lead: place('lead'), sayHello, speak: place('speak'), price: place('price'), sentences: place('sentences'), cameBack: place('came-back'), learned,
    tell: place('tell'), known: place('known'), memories: place('memories'), film: place('watch'),
    saidHello: () => {
      sayHello.removeEventListener('click', early);
      return saidHello;
    },
  });
  return () => living.learn();
}

const { connection, deviceMemory } = navigator as Navigator & { readonly connection?: Connection; readonly deviceMemory?: number };
const calm = { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, saving: connection?.saveData ?? false };
const facts: LivingFacts = {
  gpu: nameOfGpu(), touch: matchMedia('(pointer: coarse)').matches, cores: navigator.hardwareConcurrency ?? 4, memory: deviceMemory ?? null,
  calm: !mayMove(calm), wanted: new URLSearchParams(location.search).get('island'),
};

// Whatever is downloaded in one of the two places is shown in the other one too.
let learn = (): void => undefined;
let restock = (): void => undefined;
if (canLive(facts, navigator.userAgent)) {
  bringToLife(() => restock()).then((learns) => (learn = learns)).catch((error: unknown) => {
    console.error('The island could not be drawn here, so the page shows pictures of it.', error);
    makeWay(false);
    showPictures(new Motion(mayMove(calm)));
  });
} else showPictures(new Motion(mayMove(calm)));
offerInstall(place('install'), { agent: navigator.userAgent, touchPoints: navigator.maxTouchPoints, installed: matchMedia('(display-mode: standalone)').matches });
openStoreroom(() => learn()).then((refresh) => (restock = refresh)).catch((error: unknown) => console.error('The downloads could not be shown.', error));
