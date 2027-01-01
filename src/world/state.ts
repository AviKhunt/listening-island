import type { Drawing } from './drawing';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export const WEATHERS = ['clear', 'cloudy', 'mist', 'rain', 'storm', 'snow'] as const;
export const WONDERS = ['aurora', 'whale', 'fireflies', 'butterflies', 'lanterns', 'meteors', 'rainbow', 'fireworks'] as const;
export const VIEWS = ['stand', 'fly'] as const;
/** Places on the shell worth being shown. */
export const PLACES = ['pond', 'tree', 'face'] as const;
export const REALMS = ['sky', 'space', 'sea'] as const;

export type Season = (typeof SEASONS)[number];
export type Weather = (typeof WEATHERS)[number];
export type Wonder = (typeof WONDERS)[number];
export type View = (typeof VIEWS)[number];
export type Place = (typeof PLACES)[number];
/** Where the island is swimming. Weather and seasons only exist in the sky. */
export type Realm = (typeof REALMS)[number];

/** Something the visitor asked for. The only way the world ever changes. */
export type Wish =
  | { readonly kind: 'time'; readonly hour: number }
  | { readonly kind: 'weather'; readonly weather: Weather }
  | { readonly kind: 'season'; readonly season: Season }
  | { readonly kind: 'summon'; readonly wonder: Wonder; readonly on: boolean }
  | { readonly kind: 'write'; readonly text: string }
  | { readonly kind: 'draw'; readonly drawing: Drawing }
  | { readonly kind: 'grow' }
  | { readonly kind: 'sing' }
  | { readonly kind: 'view'; readonly view: View }
  | { readonly kind: 'visit'; readonly place: Place }
  | { readonly kind: 'travel'; readonly realm: Realm }
  | { readonly kind: 'calm' };

export interface World {
  readonly hour: number;
  readonly season: Season;
  readonly weather: Weather;
  readonly wonders: Readonly<Record<Wonder, boolean>>;
  readonly starText: string | null;
  /** What the visitor drew for the stars. They either write or draw. */
  readonly starDrawing: Drawing | null;
  readonly saplings: number;
  readonly view: View;
  readonly realm: Realm;
  /** Counts songs, so asking twice sings twice. */
  readonly songs: number;
}

export const MAX_STAR_TEXT = 24;
export const MAX_SAPLINGS = 12;
export const NIGHTFALL = 22;

const NO_WONDERS = Object.fromEntries(WONDERS.map((w) => [w, false])) as Record<Wonder, boolean>;

export const initialWorld: World = {
  hour: 6.7,
  season: 'summer',
  weather: 'clear',
  wonders: NO_WONDERS,
  starText: null,
  starDrawing: null,
  saplings: 0,
  view: 'stand',
  realm: 'sky',
  songs: 0,
};

const NEEDS_DARK: ReadonlySet<Wonder> = new Set(['aurora', 'fireflies', 'lanterns', 'meteors', 'fireworks']);
const NEEDS_CLEAR: ReadonlySet<Wonder> = new Set(['aurora', 'meteors', 'fireworks']);

/** Which wonders can appear without going home first. */
const AT_HOME_IN: Record<Realm, ReadonlySet<Wonder>> = {
  sky: new Set(WONDERS),
  space: new Set(['whale', 'meteors', 'fireworks']),
  sea: new Set(['whale', 'fireflies', 'lanterns']),
};

export const isNight = (hour: number): boolean => hour >= 20 || hour < 5;

const home = (w: World): World => (w.realm === 'sky' ? w : { ...w, realm: 'sky' });
const darken = (w: World): World => (isNight(w.hour) || w.realm !== 'sky' ? w : { ...w, hour: NIGHTFALL });
const openSky = (w: World): World => (w.weather === 'clear' ? w : { ...w, weather: 'clear' });
/** A sky in which everybody can see what the stars do. */
const forStars = (w: World): World => openSky(darken(w.realm === 'space' ? w : home(w)));

function setWeather(w: World, weather: Weather): World {
  if (weather === 'snow') return { ...w, weather, season: 'winter' };
  if ((weather === 'rain' || weather === 'storm') && w.season === 'winter') return { ...w, weather, season: 'spring' };
  return { ...w, weather };
}

function summon(w: World, wonder: Wonder, on: boolean): World {
  const wonders = { ...w.wonders, [wonder]: on };
  if (!on) return { ...w, wonders };
  const next = { ...(AT_HOME_IN[w.realm].has(wonder) ? w : home(w)), wonders };
  const dark = NEEDS_DARK.has(wonder) ? darken(next) : next;
  if (wonder === 'rainbow') return { ...dark, weather: 'clear', hour: isNight(dark.hour) ? 9 : dark.hour };
  return NEEDS_CLEAR.has(wonder) ? openSky(dark) : dark;
}

export function apply(w: World, wish: Wish): World {
  switch (wish.kind) {
    case 'time':
      return { ...home(w), hour: ((wish.hour % 24) + 24) % 24 };
    case 'weather':
      return setWeather(home(w), wish.weather);
    case 'season':
      return { ...home(w), season: wish.season, weather: w.weather === 'snow' && wish.season !== 'winter' ? 'clear' : w.weather };
    case 'summon':
      return summon(w, wish.wonder, wish.on);
    case 'write': {
      const text = wish.text.replace(/\s+/g, ' ').trim().slice(0, MAX_STAR_TEXT);
      return text ? { ...forStars(w), starText: text, starDrawing: null } : { ...w, starText: null, starDrawing: null };
    }
    case 'draw':
      return { ...forStars(w), starText: null, starDrawing: wish.drawing };
    case 'grow':
      return { ...w, saplings: Math.min(MAX_SAPLINGS, w.saplings + 1) };
    case 'sing':
      return { ...w, songs: w.songs + 1 };
    case 'view':
      return { ...w, view: wish.view };
    case 'visit':
      return { ...w, view: 'stand' };
    case 'travel':
      return { ...w, realm: wish.realm, weather: 'clear', wonders: NO_WONDERS, starText: wish.realm === 'space' ? w.starText : null, starDrawing: wish.realm === 'space' ? w.starDrawing : null };
    case 'calm':
      return { ...home(w), weather: 'clear', wonders: NO_WONDERS, starText: null, starDrawing: null };
  }
}

/** Takes the noise out of the sky, and leaves whatever is gentle where it is. */
export const hush = (w: World): World => ({ ...w, weather: w.weather === 'storm' ? 'cloudy' : w.weather, wonders: { ...w.wonders, fireworks: false } });

export const applyAll = (w: World, wishes: readonly Wish[]): World => wishes.reduce(apply, w);

export function hourName(hour: number): string {
  if (hour < 5) return 'deep night';
  if (hour < 7.5) return 'dawn';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'midday';
  if (hour < 16.8) return 'afternoon';
  if (hour < 18.6) return 'golden evening';
  if (hour < 20) return 'dusk';
  return 'night';
}

const WEATHER_WORDS: Record<Weather, string> = {
  clear: 'clear sky',
  cloudy: 'cloudy',
  mist: 'soft mist',
  rain: 'raining',
  storm: 'a thunderstorm',
  snow: 'snow falling',
};

const WONDER_WORDS: Record<Wonder, string> = {
  aurora: 'an aurora overhead',
  whale: 'a sky whale swimming past',
  fireflies: 'fireflies in the grass',
  butterflies: 'butterflies in the meadow',
  lanterns: 'paper lanterns floating up',
  meteors: 'shooting stars',
  rainbow: 'a rainbow',
  fireworks: 'fireworks',
};

const REALM_WORDS: Record<Exclude<Realm, 'sky'>, string> = {
  space: 'swimming through outer space among the stars',
  sea: 'swimming deep under the sea',
};

const treesOf = (saplings: number): readonly string[] => (saplings === 0 ? [] : [saplings === 1 ? 'a young tree' : `${saplings} young trees`]);

export function describeWorld(w: World): string {
  const wonders = WONDERS.filter((name) => w.wonders[name]).map((name) => WONDER_WORDS[name]);
  const written = w.starText ? [`the stars spell "${w.starText}"`] : w.starDrawing ? ['a drawing made of stars'] : [];
  const setting = w.realm === 'sky' ? [`${hourName(w.hour)} in ${w.season}`, WEATHER_WORDS[w.weather]] : [REALM_WORDS[w.realm]];
  return [...setting, ...wonders, ...treesOf(w.saplings), ...written].join(', ');
}
