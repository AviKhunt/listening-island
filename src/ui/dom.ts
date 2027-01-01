type Child = Node | string | null | false;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>> & {
  readonly class?: string;
  /** Attributes that have no property of their own, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string>>;
};

/** Builds an element. Text only ever goes in as text, so nothing a visitor says can become markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const { class: className, attrs, ...rest } = props;
  const element = document.createElement(tag);
  Object.assign(element, rest);
  if (className) element.className = className;
  Object.entries(attrs ?? {}).forEach(([name, value]) => element.setAttribute(name, value));
  element.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return element;
}

/** Whether somebody is working in here with the keyboard, and would lose their place if it went away. */
export const holdsFocus = (place: Element): boolean => place.matches(':focus-visible') || place.querySelector(':focus-visible') !== null;

/** Whether the keyboard has nowhere to go, as when the button that was pressed is no longer there. */
export const nothingFocused = (): boolean => document.activeElement === null || document.activeElement === document.body;

/** Takes the keyboard out of a place that is about to go. Browsers only do that a moment later, when somebody else may have asked already. */
export function release(place: Element): void {
  const { activeElement } = document;
  if (activeElement instanceof HTMLElement && place.contains(activeElement)) activeElement.blur();
}

/** Lets the keyboard wait somewhere that is not a control, so that the next press of Tab goes on from there. */
export function rest(place: HTMLElement): void {
  place.tabIndex = -1;
  place.focus({ preventScroll: true });
}

const SVG = 'http://www.w3.org/2000/svg';

const ICONS = {
  microphone: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  silent: 'M9 9v2a3 3 0 0 0 4.6 2.5M15 11V6a3 3 0 0 0-5.7-1.3M6 11a6 6 0 0 0 9.3 5M18 11a6 6 0 0 1-.4 2.2M12 17v4M9 21h6M4 4l16 16',
  send: 'M5 12h13M13 6l6 6-6 6',
  menu: 'M12 3l7 4v6l-7 8-7-8V7l7-4ZM12 3v6M12 9l7 4M12 9l-7 4M12 9v12',
  close: 'M6 6l12 12M18 6L6 18',
  draw: 'M4 20l1.2-4.4L16.4 4.4a2 2 0 0 1 2.8 2.8L8 18.4L4 20ZM14.5 6.3l3 3',
  picture: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4V8ZM12 16.5a3.4 3.4 0 1 0 0-6.8a3.4 3.4 0 0 0 0 6.8Z',
  left: 'M14.5 5.5L8 12l6.5 6.5',
  right: 'M9.5 5.5L16 12l-6.5 6.5',
  up: 'M5.5 14.5L12 8l6.5 6.5',
  down: 'M5.5 9.5L12 16l6.5-6.5',
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  Object.entries({ viewBox: '0 0 24 24', width: '24', height: '24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })
    .forEach(([k, v]) => svg.setAttribute(k, v));
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
