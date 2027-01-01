import { Abilities, forgetLost } from '../app/abilities';
import { browserShelf } from '../app/keeping';
import { Storeroom } from '../app/storeroom';
import { OfflineCopy } from '../offline/copy';
import { surroundings } from '../offline/surroundings';
import { whyNoMind } from '../shared/gpu';
import { Takeaway, type TakeawayPlaces } from './takeaway';

/** Puts the downloads on the page. They are the same ones as in the game, so whatever is fetched here is there too. `arrived` hears about every one that is complete. */
export async function takeawayOn(places: TakeawayPlaces, arrived: () => void): Promise<() => void> {
  let here: number | null = null;
  const refresh = (): void => {
    takeaway.refresh();
    const now = room.view().filter(({ state }) => state === 'ready').length;
    if (here !== null && now > here) arrived();
    here = now;
  };
  const shelf = browserShelf();
  const [mindBlocked] = await Promise.all([whyNoMind(), forgetLost(shelf)]);
  const abilities = new Abilities(shelf, mindBlocked, refresh);
  const room = new Storeroom(abilities, new OfflineCopy(surroundings('./')), { putsAway: true, caches: window.caches, onChange: refresh });
  const takeaway = new Takeaway(places, room, async () => navigator.storage?.persist?.());
  await room.look();
  return refresh;
}
