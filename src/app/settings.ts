import type { Shelf } from '../mind/memory';
import type { Settings } from '../ui/panel';

const KEY = 'mossback.settings';

export const defaultSettings = (prefersStillness: boolean): Settings => ({
  sound: true, voice: 1, music: 1, world: 1, captions: true, stillness: prefersStillness, buttons: false, letters: true,
});

/** A volume is a share, and everything else is on or off. */
const fits = (usual: boolean | number, saved: unknown): boolean => (typeof usual === 'number' ? typeof saved === 'number' && saved >= 0 && saved <= 1 : typeof saved === 'boolean');

export function loadSettings(shelf: Shelf, defaults: Settings): Settings {
  try {
    const saved = JSON.parse(shelf.getItem(KEY) ?? '{}') as Partial<Record<string, unknown>> | null;
    const names = Object.keys(defaults) as (keyof Settings)[];
    return names.reduce((all, name) => (fits(defaults[name], saved?.[name]) ? { ...all, [name]: saved?.[name] } : all), defaults);
  } catch {
    return defaults;
  }
}

export function saveSettings(shelf: Shelf, settings: Settings): void {
  try {
    shelf.setItem(KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('This browser would not remember the settings.', error);
  }
}
