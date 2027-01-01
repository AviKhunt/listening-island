import type { Notice } from '../ui/notice';

const PROBLEM_SECONDS = 40;

export interface Outage {
  /** The graphics card has lost everything. */
  lost(): void;
  /** It is back, and the picture has to be drawn again. */
  back(): void;
}

/** Graphics cards run out of room, reset and get swapped. The island comes back when they do. */
export function watchForOutages(canvas: HTMLCanvasElement, notice: Pick<Notice, 'offer'>, { lost, back }: Outage): void {
  let withdraw = (): void => undefined;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost();
    canvas.style.visibility = 'hidden';
    withdraw = notice.offer('The graphics card stopped drawing. The island should come back in a moment. If it does not, reload the page.', { label: 'Reload the page', act: () => location.reload() }, PROBLEM_SECONDS);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    back();
    canvas.style.visibility = '';
    withdraw();
  });
}
