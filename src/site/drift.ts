import { type Motion, watch } from './motion';
import { Reel } from './reel';

/** A picture that moves for as long as somebody sees it. Its film is not fetched before that. */
export function drift(view: HTMLElement, film: string, motion: Motion): void {
  let reel: Reel | null = null;
  let seen = false;
  const update = (): void => {
    if (!seen || !motion.moving) {
      reel?.pause();
      return;
    }
    if (!reel) {
      reel = new Reel(film, { loops: true });
      view.append(reel.element);
    }
    void reel.play();
  };
  motion.listen(update);
  watch(view, (now) => {
    seen = now;
    update();
  });
}
