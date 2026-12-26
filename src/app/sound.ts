import type { PerspectiveCamera, Vector3 } from 'three';
import { Ambience } from '../audio/ambience';
import { moodOf } from '../audio/music';
import { Room } from '../audio/room';
import { Score } from '../audio/score';
import { once } from '../shared/once';
import { MURMUR_RATE } from '../voice/murmur';
import { Speaker } from '../voice/speaker';
import type { Air } from '../world/director';
import type { World } from '../world/state';

export interface Surroundings {
  readonly air: Air;
  readonly world: World;
  /** 0 by day, 1 at night. */
  readonly night: number;
  /** 0 standing still .. 1 flying. */
  readonly moving: number;
  readonly camera: PerspectiveCamera;
  readonly mouth: Vector3;
}

function learnSong(): Promise<Float32Array> {
  const singer = new Worker(new URL('../audio/chant.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Float32Array>((resolve, reject) => {
    singer.onmessage = ({ data }: MessageEvent<Float32Array>) => resolve(data);
    singer.onerror = ({ message }) => reject(new Error(message || 'The song could not be fetched.'));
  }).finally(() => singer.terminate());
}

/** Everything you can hear. Made after the first press, because browsers stay silent until then. */
export class Sound {
  readonly room: Room;
  readonly ambience: Ambience;
  readonly score: Score;
  readonly speaker: Speaker;
  private readonly song = once(learnSong);

  constructor(readonly context: AudioContext) {
    this.room = new Room(context);
    this.ambience = new Ambience(this.room);
    this.score = new Score(this.room);
    this.speaker = new Speaker(this.room);
  }

  async sing(): Promise<void> {
    const song = await this.song().catch((error: unknown) => console.warn('Mossback has forgotten how the song goes.', error));
    if (!song) return;
    this.score.start();
    this.score.accompany(song.length / MURMUR_RATE);
    await this.speaker.sing(song);
  }

  update(dt: number, { air, world, night, moving, camera, mouth }: Surroundings): void {
    this.score.mood = moodOf(world);
    this.score.update();
    this.ambience.update(dt, air, night, moving);
    this.speaker.update(dt, mouth);
    this.room.listenFrom(camera);
  }

  /** A tab nobody is looking at goes quiet, and picks up where it stopped. */
  pause(hidden: boolean): void {
    void (hidden ? this.context.suspend() : this.context.resume());
  }
}
