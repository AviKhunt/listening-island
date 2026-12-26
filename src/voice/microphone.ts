import { Resampler } from './resample';
import tap from './tap.worklet?worker&url';

/** What the hearing model expects. */
export const HEARING_RATE = 16000;

const REASONS: Readonly<Record<string, string>> = {
  NotAllowedError: 'The microphone is blocked for this page. Allow it in the address bar, or type instead.',
  NotFoundError: 'No microphone was found. Plug one in, or type instead.',
  NotReadableError: 'Another app is using the microphone. Close it there, or type instead.',
};

/** Says what went wrong with a microphone, and what to do about it. */
export const whyNoMicrophone = (error: unknown): string =>
  (error instanceof DOMException && REASONS[error.name]) || 'The microphone could not be opened. You can type instead.';

export interface Microphone {
  close(): void;
}

/** Opens the microphone and passes on what it hears, at the rate the hearing model needs. `onLost` is told if it is unplugged or forbidden later. */
export async function openMicrophone(context: AudioContext, onSound: (piece: Float32Array) => void, onLost: () => void): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('No microphone support', 'NotFoundError');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  try {
    await context.audioWorklet.addModule(tap);
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    throw error;
  }
  const resampler = new Resampler(context.sampleRate, HEARING_RATE);
  const source = context.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(context, 'tap', { numberOfOutputs: 0 });
  node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => onSound(resampler.process(data));
  source.connect(node);
  // Browsers only say this about a track that ended by itself.
  stream.getAudioTracks().forEach((t) => t.addEventListener('ended', onLost, { once: true }));
  return {
    close: () => {
      node.port.onmessage = null;
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
