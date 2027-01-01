import { once } from '../shared/once';
import type { Settings } from '../ui/panel';
import { Sound } from './sound';

type Heard = Pick<Settings, 'sound' | 'voice' | 'music' | 'world'>;

/** Opens the sound system once somebody has pressed something, and decides whether anything of it may be heard. */
export class Loudspeaker {
  sound: Sound | null = null;
  private context: AudioContext | null = null;
  /** Something else on the page can be heard. */
  private aside = false;
  private readonly system = once(async (): Promise<Sound> => {
    // The larger the steps the sound is made in, the fewer of them a busy computer misses. Every one that is missed crackles.
    const context = new AudioContext({ latencyHint: 'playback' });
    this.context = context;
    await context.resume();
    this.sound = this.make(context);
    this.adjust(this.settings);
    return this.sound;
  });

  constructor(private settings: Heard, private readonly make: (context: AudioContext) => Sound = (context) => new Sound(context)) {}

  /** Null if this browser has no sound. One that was asked too early only answers once it is asked again, when somebody presses something. */
  open(): Promise<Sound | null> {
    if (!this.sound) void this.context?.resume().catch(() => undefined);
    return this.system().catch((error: unknown) => {
      console.warn('There will be no sound.', error);
      return null;
    });
  }

  adjust(settings: Heard): void {
    this.settings = settings;
    this.sound?.room.mute(this.aside || !settings.sound);
    this.sound?.room.setVolumes(settings);
  }

  /** Silent for a while, whatever is changed in the meantime. */
  stepAside(on: boolean): void {
    this.aside = on;
    this.adjust(this.settings);
  }
}
