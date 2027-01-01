import type { News } from '../../app/website';

/** The colours of everything that lies on the page. */
export interface Colours {
  readonly plate: string;
  readonly ink: string;
  /** For what matters less. */
  readonly soft: string;
  /** Buttons, and what is written on them. */
  readonly accent: string;
  readonly on: string;
}

/** The page takes on the light of the sky that the visitor has asked for. */
export const MOODS: Readonly<Record<News['mood'], Colours>> = {
  dawn: { plate: '#f3e7e3', ink: '#2b1d22', soft: '#5f474e', accent: '#7c2b3a', on: '#fff4f0' },
  day: { plate: '#e9f1ee', ink: '#0f221f', soft: '#41564f', accent: '#14453c', on: '#eef4ea' },
  dusk: { plate: '#3a2238', ink: '#fbe9e2', soft: '#dcc0bd', accent: '#ffb27a', on: '#2a1428' },
  night: { plate: '#0f1c30', ink: '#e6edf8', soft: '#b0bed3', accent: '#ffc873', on: '#0f1c30' },
  rain: { plate: '#24343b', ink: '#e5eef0', soft: '#b7c6cb', accent: '#9fdce6', on: '#14252b' },
  snow: { plate: '#f1f5fa', ink: '#14263a', soft: '#47586c', accent: '#1d4e89', on: '#ffffff' },
  space: { plate: '#170f2b', ink: '#ece6fb', soft: '#bdb2dd', accent: '#c6a8ff', on: '#170f2b' },
  sea: { plate: '#06313f', ink: '#e0f7f5', soft: '#a8d2d5', accent: '#86f0dc', on: '#05303c' },
};

export function paint(page: HTMLElement, mood: News['mood']): void {
  if (page.dataset.mood === mood) return;
  page.dataset.mood = mood;
  Object.entries(MOODS[mood]).forEach(([name, colour]) => page.style.setProperty(`--on-page-${name}`, colour));
}
