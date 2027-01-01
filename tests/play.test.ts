import { describe, expect, test, vi } from 'vitest';
import { Play } from '../src/play/play';
import type { Drawing } from '../src/world/drawing';
import type { Wish } from '../src/world/state';

const DRAWING: Drawing = [[[0, 0.6, -0.8], [0.1, 0.6, -0.79]]];

function setting() {
  const order: string[] = [];
  const wishes: Wish[] = [];
  const noted = (what: string) => vi.fn(() => void order.push(what));
  const ground = {
    say: vi.fn(async (_: string) => void order.push('says something')), grant: vi.fn((granted: readonly Wish[]) => void (wishes.push(...granted), order.push('the sky changes'))),
    hush: noted('is quiet'), watchSky: noted('looks up'), lookBack: noted('looks back'), changed: vi.fn(), photograph: vi.fn(async () => void order.push('takes the picture')), pose: vi.fn(async (): Promise<void> => void order.push('holds still')),
    board: {
      isOpen: false,
      open: vi.fn(() => void ((ground.board.isOpen = true), order.push('opens the sheet'))), close: vi.fn(() => void (ground.board.isOpen = false)),
      finish: vi.fn(() => void (ground.board.isOpen = false)), stop: vi.fn(() => void (ground.board.isOpen = false)), update: vi.fn(), remind: vi.fn(),
    },
    mayPlay: vi.fn(() => true), putAway: noted('puts the picture away'), failed: vi.fn(), overheard: vi.fn(), hasTime: vi.fn(() => true), enjoy: vi.fn((_bliss: number, _side: number) => undefined),
    chance: () => 0,
  };
  return { play: new Play(ground), ground, order, wishes };
}

describe('drawing in the stars', () => {
  test('begins with a dark sky, and nobody talks into it', () => {
    const { play, ground, order, wishes } = setting();
    play.start('draw');
    expect(order).toEqual(['is quiet', 'the sky changes', 'looks up', 'opens the sheet']);
    expect(wishes).toEqual([{ kind: 'view', view: 'stand' }, { kind: 'draw', drawing: [] }]);
    expect(play.active).toBe(true);
    expect(ground.changed).toHaveBeenCalledOnce();
    expect(ground.say).not.toHaveBeenCalled();
  });

  test('ends with the stars in their new places, and with a word about it', async () => {
    const { play, ground, wishes } = setting();
    play.start('draw');
    // The sheet puts itself away.
    ground.board.isOpen = false;
    await play.drawn(DRAWING);
    expect(wishes.at(-1)).toEqual({ kind: 'draw', drawing: DRAWING });
    expect(ground.say).toHaveBeenCalledOnce();
    expect(ground.lookBack, 'not before they have arrived').not.toHaveBeenCalled();
    expect(play.active).toBe(false);
  });

  test('can be given up, and then the sky is as empty as before, without a word', () => {
    const { play, ground, wishes } = setting();
    play.start('draw');
    play.leave();
    expect(wishes.at(-1)).toEqual({ kind: 'write', text: '' });
    expect(ground.lookBack).toHaveBeenCalledOnce();
    expect(ground.board.close).toHaveBeenCalledOnce();
    expect(ground.say).not.toHaveBeenCalled();
    expect(play.active).toBe(false);
    ground.grant.mockClear();
    play.leave();
    expect(ground.grant, 'there is nothing left to give up').not.toHaveBeenCalled();
  });

  test('hears when somebody is done, and nothing else in the meantime', () => {
    const { play, ground } = setting();
    play.start('draw');
    expect(play.hear('What a lovely evening')).toBe(true);
    expect(play.hear('Take a picture')).toBe(true);
    expect(ground.photograph).not.toHaveBeenCalled();
    expect(ground.board.remind, 'somebody should know how to get out').toHaveBeenCalledTimes(2);
    expect(ground.overheard.mock.calls, 'in case it was more than that').toEqual([['What a lovely evening'], ['Take a picture']]);
    expect(play.active).toBe(true);
    expect(play.hear('Okay, I am done')).toBe(true);
    expect(ground.board.finish).toHaveBeenCalledOnce();
    play.start('draw');
    expect(play.hear('Stop drawing')).toBe(true);
    expect(ground.board.stop).toHaveBeenCalledOnce();
  });

  test('is not begun twice', () => {
    const { play, ground } = setting();
    play.start('draw');
    play.start('draw');
    expect(ground.board.open).toHaveBeenCalledOnce();
  });
});

describe('taking a picture', () => {
  test('waits until it holds still, and says something afterwards', async () => {
    const { play, order, ground } = setting();
    await play.start('picture');
    expect(order).toEqual(['is quiet', 'holds still', 'takes the picture', 'says something']);
    expect(ground.changed, 'the page steps back for it, and returns').toHaveBeenCalledTimes(2);
    expect(ground.grant, 'the sky stays as it is').not.toHaveBeenCalled();
  });

  test('has the turtle in the middle, because nothing else is in the way until it is taken', async () => {
    const { play, ground } = setting();
    const inTheWay: boolean[] = [];
    ground.changed.mockImplementation(() => void inTheWay.push(!play.active));
    await play.start('picture');
    expect(inTheWay).toEqual([false, true]);
  });

  test('does not wait for whatever is said in the meantime', async () => {
    const { play, ground } = setting();
    const taken = play.start('picture');
    expect(play.hear('Draw in the stars')).toBe(true);
    await taken;
    expect(ground.board.open).not.toHaveBeenCalled();
  });

  test('ends at once for something more important, and nothing covers that afterwards', async () => {
    const { play, ground, order } = setting();
    let hold = (): void => undefined;
    ground.pose.mockImplementationOnce(() => new Promise<void>((resolve) => (hold = resolve)));
    const taken = play.start('picture');
    play.leave();
    expect(play.active).toBe(false);
    expect(order.at(-1)).toBe('puts the picture away');
    hold();
    await taken;
    expect(ground.photograph).not.toHaveBeenCalled();
    expect(ground.say).not.toHaveBeenCalled();
    expect(ground.changed, 'once to begin, once to end').toHaveBeenCalledTimes(2);
  });

  test('is put away for something more important, also when it has been taken already', async () => {
    const { play, ground } = setting();
    await play.start('picture');
    play.leave();
    expect(ground.putAway).toHaveBeenCalledOnce();
  });

  test('one at a time', async () => {
    const { play, ground } = setting();
    await Promise.all([play.start('picture'), play.start('picture')]);
    expect(ground.photograph).toHaveBeenCalledOnce();
    await play.start('picture');
    expect(ground.photograph).toHaveBeenCalledTimes(2);
  });

  test('that did not work out does not stand in the way of the next one', async () => {
    const { play, ground } = setting();
    const reason = new Error('no room');
    ground.photograph.mockRejectedValueOnce(reason);
    play.hear('Take a picture');
    await vi.waitFor(() => expect(ground.failed, 'however it was asked for').toHaveBeenCalledWith(reason));
    expect(play.active).toBe(false);
    await play.start('picture');
    expect(ground.say).toHaveBeenCalledOnce();
  });
});

describe('being stroked', () => {
  test('by asking for it is as good as by hand', () => {
    const { play, ground } = setting();
    play.start('stroke');
    for (let t = 0; t < 2; t += 1 / 60) play.update(1 / 60);
    expect(ground.enjoy.mock.lastCall![0]).toBeGreaterThan(0.9);
    expect(ground.say, 'the conversation answers that').not.toHaveBeenCalled();
  });

  test('shows on its face, and on the side where the hand is', () => {
    const { play, ground } = setting();
    for (let t = 0; t < 3; t += 1 / 60) {
      play.stroked(1 / 60, 0.8);
      play.update(1 / 60);
    }
    const [bliss, side] = ground.enjoy.mock.lastCall!;
    expect(bliss).toBeGreaterThan(0.8);
    expect(side).toBeGreaterThan(0.6);
  });

  test('is remarked upon only when nobody is talking', () => {
    const { play, ground } = setting();
    const enjoyIt = (): void => {
      for (let t = 0; t < 40; t += 1 / 60) {
        if (t < 3) play.stroked(1 / 60, 0);
        play.update(1 / 60);
      }
    };
    ground.hasTime.mockReturnValue(false);
    enjoyIt();
    expect(ground.say).not.toHaveBeenCalled();
    ground.hasTime.mockReturnValue(true);
    enjoyIt();
    expect(ground.say).toHaveBeenCalledOnce();
  });
});

describe('asking for a game', () => {
  test('begins it, and nobody else has to answer', () => {
    const { play, ground } = setting();
    expect(play.hear('Let me draw something')).toBe(true);
    expect(ground.board.open).toHaveBeenCalledOnce();
  });

  test('is none of its business when it is about something else', () => {
    const { play } = setting();
    expect(play.hear('Write hello in the stars')).toBe(false);
  });

  test('to stroke it gets an answer as well', () => {
    const { play } = setting();
    expect(play.hear('Can I pet you?'), 'the conversation has something to say to that').toBe(false);
    for (let t = 0; t < 2; t += 1 / 60) play.update(1 / 60);
    expect(play.stroking.bliss).toBeGreaterThan(0.9);
  });

  test('has to wait while there is nothing to draw on, or something more important', () => {
    const { play, ground } = setting();
    ground.mayPlay.mockReturnValue(false);
    expect(play.hear('Let me draw something')).toBe(false);
    play.start('draw');
    expect(ground.board.open).not.toHaveBeenCalled();
  });
});
