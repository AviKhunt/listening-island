import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, Ray, RingGeometry, SphereGeometry, Vector3, type WebXRManager, type XRTargetRaySpace } from 'three';
import { steady } from './sticks';

const LANTERN = 0xffc873;
const FULL_BEAM = 0.75;
const RESTING_BEAM = 0.28;
/** Gamepads for headsets keep the thumbstick on these axes. */
const [STICK_X, STICK_Y] = [2, 3];

const glow = (opacity: number): MeshBasicMaterial => new MeshBasicMaterial({ color: LANTERN, transparent: true, opacity, toneMapped: false, depthWrite: false });

interface Hand {
  readonly space: XRTargetRaySpace;
  readonly beam: Mesh<CylinderGeometry, MeshBasicMaterial>;
  source: XRInputSource | null;
}

export interface Push {
  readonly x: number;
  readonly y: number;
}

const STILL: Push = { x: 0, y: 0 };

/** Both hands, whether they hold controllers or nothing at all. Each carries a small light to point with. */
export class Hands {
  /** Lives in the visitor's room. */
  readonly group = new Group();
  /** Lies on the ground where they would land. */
  readonly ring: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly hands: readonly Hand[];
  private readonly ray = new Ray();

  constructor(xr: WebXRManager, choose: (hand: number) => void) {
    this.hands = [0, 1].map((i) => this.hold(xr.getController(i), () => choose(i)));
    this.ring = new Mesh(new RingGeometry(0.26, 0.32, 48).rotateX(-Math.PI / 2), glow(FULL_BEAM));
    this.ring.visible = false;
  }

  get count(): number {
    return this.hands.length;
  }

  /** Where a hand is pointing, in the world, or null when it cannot be seen. */
  pointing(i: number): Ray | null {
    const { space, source } = this.hands[i];
    if (!source || !space.visible || source.targetRayMode !== 'tracked-pointer') return null;
    this.ray.origin.setFromMatrixPosition(space.matrixWorld);
    this.ray.direction.set(0, 0, -1).transformDirection(space.matrixWorld);
    return this.ray;
  }

  /** Draws a hand's beam as far as whatever it has found. */
  reach(i: number, distance: number | null): void {
    const { beam } = this.hands[i];
    const length = distance ?? RESTING_BEAM;
    beam.scale.set(1, 1, length);
    beam.material.opacity = distance === null ? RESTING_BEAM : FULL_BEAM;
  }

  showLanding(at: Vector3 | null): void {
    this.ring.visible = at !== null;
    if (at) this.ring.position.copy(at);
  }

  /** The thumbstick on one side, with the wobble taken out. */
  stick(side: XRHandedness): Push {
    const axes = this.hands.find((h) => h.source?.handedness === side)?.source?.gamepad?.axes;
    return axes && axes.length > STICK_Y ? { x: steady(axes[STICK_X]), y: steady(axes[STICK_Y]) } : STILL;
  }

  /** Shakes whatever they are holding. */
  tremble(strength: number, seconds: number): void {
    this.hands.forEach(({ source }) => {
      const [motor] = (source?.gamepad as { readonly hapticActuators?: readonly { pulse?(value: number, ms: number): Promise<boolean> }[] } | undefined)?.hapticActuators ?? [];
      // Losing a tremble is not worth telling anyone about.
      motor?.pulse?.(Math.min(1, strength), seconds * 1000).catch(() => undefined);
    });
  }

  private hold(space: XRTargetRaySpace, choose: () => void): Hand {
    const beam = new Mesh(new CylinderGeometry(0.0012, 0.0022, 1, 6, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5), glow(RESTING_BEAM));
    const light = new Mesh(new SphereGeometry(0.006, 16, 12), glow(0.95));
    const hand: Hand = { space, beam, source: null };
    space.add(beam, light);
    space.addEventListener('connected', ({ data }) => (hand.source = data));
    space.addEventListener('disconnected', () => (hand.source = null));
    space.addEventListener('select', choose);
    this.group.add(space);
    return hand;
  }
}
