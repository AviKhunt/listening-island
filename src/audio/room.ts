import { Quaternion, Vector3, type Camera } from 'three';
import { echo } from './tones';

const ECHO_SECONDS = 4.2;
const OPEN_AIR = 20000;
const UNDER_WATER = 520;
/** How strong every kind of sound is at full volume, so that they sit well together. */
const MIX = { voice: 1, world: 0.9, music: 0.5 } as const;
/** Music and weather step back while Mossback speaks, the music further. A song needs its music. */
const DUCKED = { speech: { music: 0.3, world: 0.55 }, song: { music: 0.42, world: 1 } } as const;

const FORWARD = new Vector3();
const UP = new Vector3();
const AT = new Vector3();
const TURN = new Quaternion();

export type VolumeName = keyof typeof MIX;
/** 0 is silent, 1 as loud as it gets. */
export type Volumes = Readonly<Record<VolumeName, number>>;

const NAMES = Object.keys(MIX) as VolumeName[];
/** Ears hear in ratios, and half way up should sound half as loud. */
const strengthOf = (volume: number): number => volume ** 2;

/** The place all sound passes through on its way to your ears. */
export class Room {
  readonly voice: GainNode;
  readonly world: GainNode;
  readonly music: GainNode;
  /** Anything sent here comes back as an echo, which is as loud as the kind of sound it belongs to. */
  readonly echoes: Readonly<Record<VolumeName, GainNode>>;
  private readonly out: DynamicsCompressorNode;
  private readonly volume: GainNode;
  private readonly ducks: Readonly<Record<'music' | 'world', GainNode>>;
  private readonly water: BiquadFilterNode;

  constructor(readonly context: AudioContext) {
    const gain = (value: number): GainNode => new GainNode(context, { gain: value });
    this.volume = gain(1);
    this.out = new DynamicsCompressorNode(context, { threshold: -14, knee: 12, ratio: 5, attack: 0.004, release: 0.22 });
    this.water = new BiquadFilterNode(context, { type: 'lowpass', frequency: OPEN_AIR, Q: 0.4 });
    this.voice = gain(MIX.voice);
    this.world = gain(MIX.world);
    this.music = gain(MIX.music);
    this.ducks = { music: gain(1), world: gain(1) };
    this.echoes = { voice: gain(1), world: gain(1), music: gain(1) };
    const tail = new ConvolverNode(context, { buffer: this.draw([1, 2].map((seed) => echo(context.sampleRate, ECHO_SECONDS, seed))) });
    this.voice.connect(this.out);
    this.world.connect(this.ducks.world).connect(this.water);
    this.music.connect(this.ducks.music).connect(this.water);
    this.water.connect(this.out);
    NAMES.forEach((name) => this.echoes[name].connect(tail));
    tail.connect(gain(0.5)).connect(this.out);
    this.out.connect(this.volume).connect(context.destination);
  }

  /** Turns drawn samples into something that can be played. One array for each ear. */
  draw(channels: readonly Float32Array[], rate = this.context.sampleRate): AudioBuffer {
    const buffer = new AudioBuffer({ numberOfChannels: channels.length, length: Math.max(1, channels[0].length), sampleRate: rate });
    channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    return buffer;
  }

  /** 0 in open air, 1 deep under the sea. */
  submerge(depth: number): void {
    this.ease(this.water.frequency, OPEN_AIR * (UNDER_WATER / OPEN_AIR) ** depth, 0.5);
  }

  speaking(now: boolean, what: keyof typeof DUCKED = 'speech'): void {
    (['music', 'world'] as const).forEach((name) => this.ease(this.ducks[name].gain, now ? DUCKED[what][name] : 1, now ? 0.25 : 1.4));
  }

  mute(silent: boolean): void {
    this.ease(this.volume.gain, silent ? 0 : 1, 0.08);
  }

  setVolumes(volumes: Volumes): void {
    NAMES.forEach((name) => {
      const strength = strengthOf(volumes[name]);
      this.ease(this[name].gain, MIX[name] * strength, 0.08);
      this.ease(this.echoes[name].gain, strength, 0.08);
    });
  }

  ease(param: AudioParam, to: number, seconds: number): void {
    param.setTargetAtTime(to, this.context.currentTime, seconds);
  }

  /** Puts your ears where the camera is. */
  listenFrom(camera: Camera): void {
    const { listener } = this.context;
    camera.getWorldPosition(AT);
    camera.getWorldQuaternion(TURN);
    FORWARD.set(0, 0, -1).applyQuaternion(TURN);
    UP.set(0, 1, 0).applyQuaternion(TURN);
    if (!listener.positionX) {
      listener.setPosition(AT.x, AT.y, AT.z);
      listener.setOrientation(FORWARD.x, FORWARD.y, FORWARD.z, UP.x, UP.y, UP.z);
      return;
    }
    const put = (param: AudioParam, value: number): void => this.ease(param, value, 0.03);
    put(listener.positionX, AT.x);
    put(listener.positionY, AT.y);
    put(listener.positionZ, AT.z);
    put(listener.forwardX, FORWARD.x);
    put(listener.forwardY, FORWARD.y);
    put(listener.forwardZ, FORWARD.z);
    put(listener.upX, UP.x);
    put(listener.upY, UP.y);
    put(listener.upZ, UP.z);
  }

  /** A second way out, for recording. */
  record(): MediaStream {
    const tap = this.context.createMediaStreamDestination();
    this.volume.connect(tap);
    return tap.stream;
  }
}
