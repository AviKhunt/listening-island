/** A damped spring, integrated exactly so slow frames cannot make it explode. */
export class Spring {
  velocity = 0;

  constructor(public value: number) {}

  /** `frequency` in swings per second, `damping` 1 for no overshoot. */
  step(target: number, frequency: number, damping: number, dt: number): number {
    const omega = frequency * Math.PI * 2;
    const x = this.value - target;
    if (damping >= 0.999) {
      const drift = this.velocity + omega * x;
      const decay = Math.exp(-omega * dt);
      this.value = target + (x + drift * dt) * decay;
      this.velocity = (this.velocity - omega * drift * dt) * decay;
      return this.value;
    }
    const swing = omega * Math.sqrt(1 - damping * damping);
    const decay = Math.exp(-damping * omega * dt);
    const c = Math.cos(swing * dt);
    const s = Math.sin(swing * dt);
    const b = (this.velocity + damping * omega * x) / swing;
    this.value = target + decay * (x * c + b * s);
    this.velocity = decay * (this.velocity * c - ((this.velocity * damping * omega + omega * omega * x) / swing) * s);
    return this.value;
  }
}
