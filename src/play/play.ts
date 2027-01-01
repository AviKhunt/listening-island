import { damp } from '../shared/math';
import type { Drawing } from '../world/drawing';
import type { Wish } from '../world/state';
import { endIn, playIn, type Game } from './asking';
import { DRAWN, oneOf, PHOTOGRAPHED, STROKED } from './lines';
import { Stroking } from './stroking';

export interface Board {
  readonly isOpen: boolean;
  open(): void;
  /** Puts the sheet away, and tells nobody. */
  close(): void;
  /** As if somebody had pressed the button for it. */
  finish(): void;
  stop(): void;
  /** Somebody talks to it, and may not know how to go on. */
  remind(): void;
  update(): void;
}

/** The little of the island that is needed to play on it. */
export interface Playground {
  readonly board: Board;
  say(text: string): Promise<void>;
  /** Ends whatever is going on, so that nobody is talked into what they are doing. */
  hush(): void;
  grant(wishes: readonly Wish[]): void;
  /** Lifts the visitor's eyes to the stars, and keeps them there. */
  watchSky(): void;
  lookBack(): void;
  /** Somebody begins to draw or to take a picture, or has finished, and the rest of the page has to make room or may come back. */
  changed(): void;
  /** Looks at the visitor and holds still. */
  pose(): Promise<void>;
  photograph(): Promise<void>;
  /** Closes the picture that was taken, if it is still there to be seen. */
  putAway(): void;
  /** There will be no picture. */
  failed(reason: unknown): void;
  /** Something was said that is not about the game. Nobody answers, unless it may have been a cry for help. */
  overheard(text: string): void;
  /** How good a hand on its head feels, 0..1, and on which side that is, -1..1. */
  enjoy(bliss: number, side: number): void;
  /** In a headset there is nothing to draw on and nothing to press, and some things are more important. */
  mayPlay(): boolean;
  /** Whether nobody is talking, or about to. */
  hasTime(): boolean;
  chance(): number;
}

/** How quickly it leans over to the other side. */
const LEANS_OVER = 4;

/** What can be done on the island with the hands: drawing in the stars, taking a picture, stroking the turtle. */
export class Play {
  readonly stroking: Stroking;
  private isPhotographing = false;
  /** Grows with every picture and with every interruption, so that whatever was still under way knows that it is late. */
  private step = 0;
  /** Which side of its head the hand is on. */
  private hand = 0;
  private side = 0;

  constructor(private readonly ground: Playground) {
    this.stroking = new Stroking(() => ground.hasTime() && void ground.say(oneOf(STROKED, ground.chance)));
  }

  /** Somebody is drawing or holds still for a picture, and nothing else should be in the way. */
  get active(): boolean {
    return this.ground.board.isOpen || this.isPhotographing;
  }

  /** Returns true if that was about playing, and nobody else has to answer. */
  hear(text: string): boolean {
    if (this.active) {
      this.hearMeanwhile(text);
      return true;
    }
    const game = playIn(text);
    if (!game || !this.isPossible(game)) return false;
    void this.start(game);
    return game !== 'stroke';
  }

  async start(game: Game): Promise<void> {
    if (!this.isPossible(game)) return;
    if (game === 'draw') this.draw();
    else if (game === 'picture') await this.takePicture();
    else this.stroking.imagine();
  }

  /** A hand went over its head by this share of the height of the screen. */
  stroked(distance: number, side: number): void {
    this.hand = side;
    this.stroking.feel(distance);
  }

  /** Call every frame. */
  update(dt: number): void {
    this.stroking.update(dt);
    this.side = damp(this.side, this.hand, LEANS_OVER, dt);
    this.ground.enjoy(this.stroking.bliss, this.side);
    this.ground.board.update();
  }

  /** The drawing is finished, and the stars begin to move. */
  async drawn(drawing: Drawing): Promise<void> {
    const { ground } = this;
    ground.grant([{ kind: 'draw', drawing }]);
    ground.changed();
    await ground.say(oneOf(DRAWN, ground.chance));
  }

  /** Gives up whatever was begun, without a word, because something else is more important. */
  leave(): void {
    const { ground } = this;
    this.step++;
    ground.putAway();
    if (this.isPhotographing) {
      this.isPhotographing = false;
      ground.changed();
    }
    if (!ground.board.isOpen) return;
    ground.board.close();
    this.givenUp();
  }

  /** The sheet has been put away by whoever drew on it. */
  givenUp(): void {
    this.ground.grant([{ kind: 'write', text: '' }]);
    this.ground.lookBack();
    this.ground.changed();
  }

  private isPossible(game: Game): boolean {
    return game === 'stroke' || this.ground.mayPlay();
  }

  private hearMeanwhile(text: string): void {
    const { board } = this.ground;
    const end = board.isOpen ? endIn(text) : null;
    if (end) {
      board[end]();
      return;
    }
    board.remind();
    this.ground.overheard(text);
  }

  private draw(): void {
    const { ground } = this;
    if (this.active) return;
    ground.hush();
    // Without anything in it yet, this is a dark and empty sky.
    ground.grant([{ kind: 'view', view: 'stand' }, { kind: 'draw', drawing: [] }]);
    ground.watchSky();
    ground.board.open();
    ground.changed();
  }

  private async takePicture(): Promise<void> {
    const { ground } = this;
    if (this.active) return;
    const step = ++this.step;
    const isLate = (): boolean => step !== this.step;
    this.isPhotographing = true;
    ground.hush();
    ground.changed();
    try {
      await ground.pose();
      if (isLate()) return;
      await ground.photograph();
    } catch (reason) {
      if (isLate()) return;
      this.endPicture();
      ground.failed(reason);
      return;
    }
    if (isLate()) return;
    this.endPicture();
    await ground.say(oneOf(PHOTOGRAPHED, ground.chance));
  }

  private endPicture(): void {
    this.isPhotographing = false;
    this.ground.changed();
  }
}
