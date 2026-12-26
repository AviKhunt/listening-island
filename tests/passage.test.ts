import { describe, expect, test } from 'vitest';
import { Passage } from '../src/world/passage';

const FRAME = 1 / 60;
const travel = (passage: Passage, realm: 'sky' | 'space' | 'sea', seconds: number, watch?: () => void): void => {
  for (let t = 0; t < seconds; t += FRAME) {
    passage.update(FRAME, realm);
    watch?.();
  }
};

describe('travelling between realms', () => {
  test('stays put while nobody has asked to leave', () => {
    const passage = new Passage('sky');
    travel(passage, 'sky', 3);
    expect([passage.here, passage.depth]).toEqual(['sky', 0]);
  });

  test('changes place only while cloud hides everything', () => {
    const passage = new Passage('sky');
    let before: string = passage.here;
    let depthAtChange = 0;
    travel(passage, 'space', 10, () => {
      if (passage.here !== before) depthAtChange = passage.depth;
      before = passage.here;
    });
    expect(passage.here).toBe('space');
    expect(depthAtChange).toBeCloseTo(1);
  });

  test('comes out of the cloud again', () => {
    const passage = new Passage('sky');
    travel(passage, 'sea', 10);
    expect(passage.depth).toBe(0);
  });

  test('never jumps, even when the visitor changes their mind on the way out', () => {
    const passage = new Passage('sky');
    let last = 0;
    let steepest = 0;
    const watch = (): void => {
      steepest = Math.max(steepest, Math.abs(passage.depth - last));
      last = passage.depth;
    };
    travel(passage, 'space', 4, watch);
    travel(passage, 'sea', 14, watch);
    expect(passage.here).toBe('sea');
    expect(steepest).toBeLessThan(0.03);
  });

  test('turns back without a trace if asked to before leaving', () => {
    const passage = new Passage('sky');
    travel(passage, 'space', 0.5);
    travel(passage, 'sky', 10);
    expect([passage.here, passage.depth]).toEqual(['sky', 0]);
  });

  test('clears within a second when the visitor asks for less movement on the way', () => {
    const passage = new Passage('sky');
    travel(passage, 'space', 3);
    expect(passage.depth).toBeCloseTo(1);
    let last = passage.depth;
    let steepest = 0;
    for (let t = 0; t < 1; t += FRAME) {
      passage.skip(FRAME, 'space');
      steepest = Math.max(steepest, last - passage.depth);
      last = passage.depth;
    }
    expect([passage.here, passage.depth]).toEqual(['space', 0]);
    expect(steepest).toBeLessThan(0.05);
  });

  test('can travel again after a trip was cut short', () => {
    const passage = new Passage('sky');
    travel(passage, 'space', 3);
    for (let t = 0; t < 1; t += FRAME) passage.skip(FRAME, 'space');
    travel(passage, 'space', 1);
    expect(passage.depth).toBe(0);
    travel(passage, 'sea', 10);
    expect([passage.here, passage.depth, passage.climb]).toEqual(['sea', 0, -1]);
  });

  test.each(['space', 'sea'] as const)('leaves no cloud behind when less movement is asked for and taken back at once, on the way to %s', (next) => {
    const passage = new Passage('sky');
    travel(passage, 'space', 3);
    for (let t = 0; t < 0.2; t += FRAME) passage.skip(FRAME, 'space');
    let last = passage.depth;
    let steepest = 0;
    travel(passage, next, 10, () => {
      steepest = Math.max(steepest, Math.abs(passage.depth - last));
      last = passage.depth;
    });
    expect([passage.here, passage.depth]).toEqual([next, 0]);
    expect(steepest).toBeLessThan(0.05);
  });

  test('changes place without any cloud for a visitor who asked for less movement before leaving', () => {
    const passage = new Passage('sky');
    passage.skip(FRAME, 'sea');
    expect([passage.here, passage.depth]).toEqual(['sea', 0]);
  });

  test('knows which way it is going, so the clouds can rush past the other way', () => {
    const passage = new Passage('sky');
    expect(passage.climb).toBe(0);
    passage.update(0.1, 'space');
    expect(passage.climb).toBe(1);
    const dive = new Passage('space');
    dive.update(0.1, 'sea');
    expect(dive.climb).toBe(-1);
  });
});
