/** The part of the page that can be seen, in pixels. An on-screen keyboard covers the rest. */
export interface Sight {
  readonly width: number;
  readonly height: number;
  /** How far down the page it begins. */
  readonly top: number;
}

type Page = Pick<HTMLElement, 'clientWidth' | 'clientHeight'>;
type Seen = Pick<VisualViewport, 'height' | 'offsetTop' | 'scale'>;

const ROUNDING = 1;
const ENLARGED = 1.01;

/** `innerHeight` would not do. Some browsers let it shrink with the keyboard, and others do not. */
export function inSight(page: Page = document.documentElement, seen: Seen | null = window.visualViewport): Sight {
  const { clientWidth: width, clientHeight: height } = page;
  // Somebody who enlarges the page with two fingers wants to look at a part of it, not to have all of it made smaller.
  if (!seen || seen.scale > ENLARGED || height - seen.height <= ROUNDING) return { width, height, top: 0 };
  return { width, height: seen.height, top: Math.min(Math.max(seen.offsetTop, 0), height - seen.height) };
}

/** Lays the page out inside what can be seen of it. */
export function layOut({ top, height }: Sight, page: HTMLElement = document.documentElement): void {
  const covered = height < page.clientHeight;
  page.style.setProperty('--sight-top', covered ? `${top}px` : '');
  page.style.setProperty('--sight-height', covered ? `${height}px` : '');
}
