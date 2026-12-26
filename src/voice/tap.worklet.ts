/** Runs beside the sound card: gathers the microphone's sound into larger pieces and hands them over. */
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;

const PIECE = 1024;

class Tap extends AudioWorkletProcessor {
  private piece = new Float32Array(PIECE);
  private filled = 0;

  process([[channel]]: readonly (readonly Float32Array[])[]): boolean {
    if (!channel) return true;
    for (const v of channel) {
      this.piece[this.filled++] = v;
      if (this.filled < PIECE) continue;
      this.port.postMessage(this.piece, [this.piece.buffer]);
      this.piece = new Float32Array(PIECE);
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor('tap', Tap);
