import { Color, Vector2, Vector3, Vector4, type IUniform } from 'three';
import type { RGB } from '../shared/color';
import type { KeyLight, Palette } from '../world/palette';

const color = () => ({ value: new Color() });
const number = (value = 0) => ({ value });

/** One set of uniform objects, shared by reference with every material in the world. */
export class Env {
  readonly uniforms = {
    uTime: number(),
    uTravel: number(),
    uSunDir: { value: new Vector3(0, 1, 0) },
    uSunColor: color(),
    uTrueSun: { value: new Vector3(0, 1, 0) },
    uTrueMoon: { value: new Vector3(0, 1, 0) },
    uZenith: color(),
    uMiddle: color(),
    uHorizon: color(),
    uSunward: color(),
    uCloudLit: color(),
    uCloudShade: color(),
    uAmbientSky: color(),
    uAmbientGround: color(),
    uStars: number(),
    uFog: number(0.0007),
    /** xy: direction, z: strength, w: how fast gusts travel. */
    uWind: { value: new Vector4(0.6, 0.8, 0.5, 0.35) },
    /** Weights for spring, summer, autumn, winter. They sum to one. */
    uSeason: { value: new Vector4(0, 1, 0, 0) },
    uSnow: number(),
    uWet: number(),
    uFlash: number(),
    uVisitor: { value: new Vector3() },
    /** x: how far into outer space, y: how far under the sea. */
    uRealm: { value: new Vector2() },
    /** 0 by day, 1 at night: how much living things glow. */
    uGlow: number(),
  } satisfies Record<string, IUniform>;

  setLight(p: Palette, light: KeyLight, sun: readonly [number, number, number]): void {
    const u = this.uniforms;
    const put = (target: { value: Color }, c: RGB) => target.value.setRGB(c[0], c[1], c[2]);
    put(u.uZenith, p.zenith);
    put(u.uMiddle, p.middle);
    put(u.uHorizon, p.horizon);
    put(u.uSunward, p.sunward);
    put(u.uCloudLit, p.cloudLit);
    put(u.uCloudShade, p.cloudShade);
    put(u.uAmbientSky, p.ambientSky);
    put(u.uAmbientGround, p.ambientGround);
    put(u.uSunColor, p.sun);
    u.uSunColor.value.multiplyScalar(p.sunPower * light.strength);
    u.uSunDir.value.set(...light.direction);
    u.uTrueSun.value.set(...sun);
    if (light.isMoon) u.uTrueMoon.value.set(...light.direction);
    u.uStars.value = p.stars;
  }
}
