import { h } from '../ui/dom';

export interface ReelOptions {
  readonly loops: boolean;
  readonly onEnd?: () => void;
}

/** A silent film that lies over a still picture and shows itself once it runs. */
export class Reel {
  readonly element: HTMLVideoElement;

  constructor(src: string, { loops, onEnd }: ReelOptions) {
    // Set as attributes too, because a phone only lets a film start by itself if they are there.
    this.element = h('video', { muted: true, loop: loops, playsInline: true, preload: 'auto', attrs: { src, muted: '', playsinline: '', 'aria-hidden': 'true', tabindex: '-1' } });
    this.element.addEventListener('playing', () => this.element.classList.add('is-moving'));
    if (onEnd) this.element.addEventListener('ended', onEnd);
  }

  /** Answers whether the browser lets it run. Being stopped before it could start does not count as a refusal. */
  async play(): Promise<boolean> {
    try {
      await this.element.play();
      return true;
    } catch (error) {
      return error instanceof DOMException && error.name === 'AbortError';
    }
  }

  pause(): void {
    this.element.pause();
  }
}
