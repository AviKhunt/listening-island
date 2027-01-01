import { DirectionalLight, Group, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { Creature } from '../creature/creature';
import { createHull } from '../creature/hull';
import { CloudSea } from '../render/clouds';
import { Env } from '../render/env';
import { CloudNoise } from '../render/noise3d';
import { Pipeline } from '../render/pipeline';
import { CloudQuilt } from '../render/quilt';
import { drawnIn, onShow, Rehearsal } from '../render/rehearsal';
import { Veil } from '../render/veil';
import type { Carvings } from '../sculpt/carve';
import { breathe } from '../shared/breathe';
import { clamp, damp, lerp, smoothstep } from '../shared/math';
import { Butterflies, Fireflies, Lanterns } from '../wonders/small';
import { Fireworks, Meteors } from '../wonders/fire';
import { Flock } from '../wonders/flock';
import { Whale } from '../wonders/whale';
import { advance, airOf, type Air } from '../world/director';
import { Drift, DRIFTS } from '../world/drift';
import { Forest } from '../world/forest';
import { createGround } from '../world/ground';
import { landMap } from '../world/land';
import { bladeGeometry, Meadow } from '../world/meadow';
import { Passage } from '../world/passage';
import { keyLight, mixPalettes, paletteAt, SEA, SPACE, sunDirection, weathered } from '../world/palette';
import { Pond } from '../world/pond';
import { heightAt, meadowAt, radiusAt, type Spot } from '../world/shell';
import { Sky } from '../world/sky';
import { Stars } from '../world/stars';
import type { World } from '../world/state';
import { Turf } from '../world/turf';
import type { Quality } from './quality';
import { SHADOW_CENTRE, shadowReach } from './shade';

/** Things that happen in the world and deserve a sound or a look. */
export interface StageEvents {
  thunder(seconds: number, strength: number): void;
  burst(at: Vector3): void;
  /** The stars have begun to write. */
  written(): void;
}

const SPACE_LIGHT = new Vector3(-0.64, 0.72, 0.02).normalize();
const SEA_LIGHT = new Vector3(0.12, 0.95, 0.3).normalize();
const CRUISE = 9;
const DARK_ENOUGH = 0.7;
/** Metres between a new tree and the next trunk, and between it and a visitor or a flower. */
const TREES_APART = 2.4;
const KEPT_CLEAR = 1.4;
const NESTLED = 7;
const SWELL = 34;
/** How far the clouds rise above the visitor's eye when the island swims through them. */
const ENGULFED = 74;
/** How far they fall away below it on the way to space. Further would be faster than anyone can follow. */
const FALLS_AWAY = 60;
/** How far they swell in mist, in a storm, and half way down into the sea. */
const MIST_SWELL = 6;
const STORM_SWELL = 5;
const DIVE_SWELL = 64;
/** How thick the air is of itself, and what each kind of weather adds. Space has next to none, and the sea is thicker than any mist. */
const HAZE = { always: 0.0007, mist: 0.0085, rain: 0.0011, storm: 0.0009, snow: 0.0017, space: 0.00002, sea: 0.0085 } as const;
/** A little sharper than a phone, for pictures seen through a lens. */
const LENS_PIXELS = 1.5;
/** At its slowest a headset still gets this share of the grass. */
const LEAST_GRASS = 0.25;
const SLOWEST = 0.55;
/** The clouds round the shell lie about this far below the level they are given, and the eye clears them within so many metres. */
const CLOUDS_LIE = 15;
const CLEARS_WITHIN = 12;
/** Layered clouds have no inside, so sight closes just before they reach the eye. */
const CLOUD_CLOSES = [0.03, 0.22] as const;
/** Share of the soft cloud layers to draw where marched clouds lie in front of them. The rest would not be noticed. */
const BEHIND_MARCHED = 0.75;
/** Things to rehearse before the page may answer a press again. */
const FEW = 8;
/** Milliseconds between one rehearsal and the next: for what may be asked for at any moment, and for what can wait. */
const SOON = 60;
const EVENTUALLY = 250;
/** Realms change this fast once cloud hides the change. */
const HIDDEN_PACE = 6;

/** Everything you can see, and how it follows the weather. */
export class Stage {
  readonly env = new Env();
  readonly scene = new Scene();
  readonly pipeline: Pipeline;
  readonly forest: Forest;
  readonly pond: Pond;
  readonly flock: Flock;
  readonly stars: Stars;
  creature: Creature | null = null;
  whale: Whale | null = null;
  /** Raises the clouds where the head comes through, 0..1. */
  breach = 0;
  /** Draws the clouds up round the shore, 0..1, so that it looks like any other island. */
  nestled = 1;
  air: Air;

  private readonly sea: CloudSea;
  private readonly quilt: CloudQuilt;
  private readonly veil: Veil;
  private readonly noise: CloudNoise;
  private readonly sky: Sky;
  private readonly sun = new DirectionalLight(0xffffff, 1);
  private readonly meadow: Meadow;
  private readonly turf: Turf;
  private readonly rehearsal: Rehearsal;
  /** Stands in for the visitor's eye where it does not matter what is seen. */
  private readonly nobody = new PerspectiveCamera();
  private readonly drifts: Record<'rain' | 'snow' | 'petals' | 'motes' | 'bubbles', Drift>;
  private readonly fireflies: Fireflies;
  private readonly butterflies: Butterflies;
  private readonly lanterns: Lanterns;
  private readonly meteors: Meteors;
  private readonly fireworks: Fireworks;
  readonly passage: Passage;
  /** Fades between realms instead of swimming through cloud, for visitors who want less movement. */
  gentle = false;
  private strikeIn = 3;
  private grass = 1;

  constructor(private readonly renderer: WebGLRenderer, private readonly quality: Quality, world: World, private readonly events: StageEvents) {
    const { env } = this;
    this.air = airOf(world);
    this.passage = new Passage(world.realm);
    this.noise = new CloudNoise(renderer);
    this.sea = new CloudSea(env, this.noise.texture, quality.cloudSteps);
    this.sea.marched = quality.clouds === 'marched';
    this.quilt = new CloudQuilt(env, this.sea, quality.mesh);
    this.veil = new Veil(env);
    this.pipeline = new Pipeline(renderer, env, this.sea, { samples: quality.samples, cloudScale: quality.cloudScale });
    // A headset needs other shaders, and makes its own.
    this.rehearsal = new Rehearsal((things) => this.pipeline.rehearse(things, this.scene, this.nobody), () => renderer.xr.isPresenting);
    this.sky = new Sky(env);
    this.stars = new Stars(env);
    this.forest = new Forest(env, quality.leaves);
    this.meadow = new Meadow(env, this.forest.trunks, quality.meadow);
    const land = landMap(this.forest.trunks);
    this.turf = new Turf(env, land, bladeGeometry(), quality.turf);
    this.pond = new Pond(env, quality.mesh);
    this.flock = new Flock(env);
    const drift = (kind: keyof typeof DRIFTS) => new Drift(env, DRIFTS[kind], land, quality.drift);
    this.drifts = { rain: drift('RAIN'), snow: drift('SNOW'), petals: drift('PETALS'), motes: drift('MOTES'), bubbles: drift('BUBBLES') };
    this.fireflies = new Fireflies(env);
    this.butterflies = new Butterflies(env);
    this.lanterns = new Lanterns(env);
    this.meteors = new Meteors(env);
    this.fireworks = new Fireworks(env, (at) => {
      env.uniforms.uFlash.value = Math.max(env.uniforms.uFlash.value, 0.16);
      events.burst(at);
    });
    this.scene.add(
      this.sky.mesh, this.stars.points, this.quilt.group, createGround(env, quality.mesh), createHull(env), this.forest.group, this.meadow.group, this.turf.mesh, this.pond.group,
      this.flock.mesh, ...Object.values(this.drifts).map((d) => d.mesh), this.fireflies.points, this.butterflies.mesh, this.lanterns.mesh, this.meteors.mesh, this.fireworks.points, this.veil.mesh,
    );
    this.lightUp();
  }

  private lightUp(): void {
    const { sun, quality } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    Object.assign(sun.shadow.camera, { near: 1, far: 280 });
    sun.shadow.normalBias = 0.12;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 2.5;
    sun.target.position.copy(SHADOW_CENTRE);
    this.scene.add(sun, sun.target);
  }

  /** Gets the graphics card ready for the first picture, and then for the rest of the world while that is being looked at. */
  async prepare(): Promise<void> {
    const { pipeline, rehearsal, scene, nobody } = this;
    await this.ahead(async () => {
      await Promise.all([pipeline.prepare(scene, scene, nobody), pipeline.preparePasses()]);
      const first = drawnIn(scene).filter(onShow);
      for (let i = 0; i < first.length; i += FEW) {
        rehearsal.now(first.slice(i, i + FEW));
        await breathe();
      }
    });
    this.catchUp();
  }

  /** Goes on with what the card has not drawn yet for a flat screen, and may be asked for later. */
  catchUp(): void {
    void this.ahead(() => this.rehearsal.slowly(drawnIn(this.scene), EVENTUALLY));
  }

  /** Being ready only saves the visitor a hitch. What could not be made ready is still drawn when its time comes. */
  private async ahead(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      console.warn('The graphics card could not be made ready ahead of time.', error);
    }
  }

  /** Brings in the creatures once they have been sculpted. `unseen` gives a headset the chance to draw them behind closed eyes first. */
  async populate({ head, whale }: Carvings, unseen: () => Promise<void>): Promise<Creature> {
    const { scene, pipeline, rehearsal, nobody } = this;
    const trees = this.forest.bonsai([
      { at: new Vector3(1.1, 5.1, -1.6), scale: 0.5 },
      { at: new Vector3(-1.7, 4.95, -3.1), scale: 0.36 },
      { at: new Vector3(0.2, 4.5, -4.6), scale: 0.3 },
    ]);
    const creature = new Creature(this.env, head, trees);
    creature.head.thinMoss(this.quality.mesh);
    const guest = new Whale(this.env, whale);
    await this.ahead(() => pipeline.prepare(new Group().add(creature.group, guest.mesh), scene, nobody));
    creature.group.visible = false;
    scene.add(creature.group, guest.mesh);
    await this.ahead(() => rehearsal.slowly([...drawnIn(creature.group), guest.mesh], SOON));
    await unseen();
    creature.group.visible = true;
    this.creature = creature;
    this.whale = guest;
    return creature;
  }

  /** Draws again what only the graphics card had, and gets it used to everything from the start. */
  redraw(): void {
    this.noise.draw(this.renderer);
    this.rehearsal.forget();
    this.catchUp();
  }

  setPixelScale(ratio: number): void {
    this.stars.setPixelScale(ratio);
    this.fireflies.setPixelScale(ratio);
    this.fireworks.setPixelScale(ratio);
  }

  /** Finds open grass near a point for a new tree, away from every other tree and from whatever else should not be grown over. */
  clearing({ x, z }: Spot, spare: readonly Spot[]): Spot | null {
    for (let ring = 0; ring < 9; ring++) {
      for (let k = 0; k < 10; k++) {
        const a = k * 2.4 + ring;
        const [px, pz] = [x + Math.cos(a) * ring * 1.3, z + Math.sin(a) * ring * 1.3];
        const roomy = this.forest.trunks.every((t) => Math.hypot(t.x - px, t.z - pz) > TREES_APART + t.radius);
        const kind = spare.every((s) => Math.hypot(s.x - px, s.z - pz) > KEPT_CLEAR);
        if (radiusAt(px, pz) < 0.86 && meadowAt(px, pz) > 0.7 && roomy && kind) return { x: px, z: pz };
      }
    }
    return null;
  }

  /** Headsets draw lighter clouds, and thinner grass when they fall behind. `detail` is 0.55..1, or null on a flat screen. */
  seenThroughLenses(detail: number | null): void {
    const layered = detail !== null || this.quality.clouds === 'layered';
    this.sea.marched = !layered;
    this.quilt.update(detail ?? (layered ? 1 : BEHIND_MARCHED));
    this.veil.cloud.value = layered ? smoothstep(CLOUD_CLOSES[0], CLOUD_CLOSES[1], this.passage.depth) : 0;
    this.veil.climb.value = this.passage.climb;
    this.veil.update();
    this.grass = detail === null ? 1 : lerp(LEAST_GRASS, 1, clamp((detail - SLOWEST) / (1 - SLOWEST)));
    if (detail !== null) this.setPixelScale(LENS_PIXELS);
  }

  update(dt: number, world: World, eye: Vector3): void {
    const { passage } = this;
    if (this.gentle) passage.skip(dt, world.realm);
    else passage.update(dt, world.realm);
    this.air = advance(this.air, { ...world, realm: passage.here }, dt, passage.depth > 0 ? HIDDEN_PACE : undefined);
    const { air, env } = this;
    const u = env.uniforms;
    u.uTime.value += dt;
    u.uTravel.value += dt * CRUISE;
    u.uVisitor.value.set(eye.x, heightAt(eye.x, eye.z), eye.z);
    this.veil.mesh.position.copy(eye);
    this.applyLight();
    this.castShadows(shadowReach(eye));
    this.applyAir(dt, eye.y);
    this.applyWonders(dt, world);

    this.forest.update(dt);
    this.meadow.update(eye, this.grass);
    this.turf.update(eye, this.grass);
    this.pond.update(dt, eye, air.rain);
    this.flock.awake = u.uStars.value < 0.75 || air.sea > 0.5;
    this.flock.update(dt);
    this.creature?.update(dt, eye);
  }

  private applyLight(): void {
    const { air, env, sun } = this;
    const elsewhere = Math.max(air.space, air.sea);
    const palette = mixPalettes(mixPalettes(weathered(paletteAt(air.hour), air), SPACE, air.space), SEA, air.sea);
    const light = keyLight(air.hour);
    const aim = new Vector3(...light.direction).lerp(SPACE_LIGHT, air.space).lerp(SEA_LIGHT, air.sea).normalize();
    const disc = new Vector3(...sunDirection(air.hour)).lerp(SPACE_LIGHT, air.space).lerp(SEA_LIGHT, air.sea).normalize();
    env.setLight(
      palette,
      { direction: [aim.x, aim.y, aim.z], strength: lerp(light.strength, 1, elsewhere), isMoon: light.isMoon && elsewhere < 0.5 },
      [disc.x, disc.y, disc.z],
    );
    env.uniforms.uGlow.value = Math.max(palette.stars, air.sea * 0.7);
    sun.position.copy(aim).multiplyScalar(135).add(SHADOW_CENTRE);
  }

  private castShadows(reach: number): void {
    const { camera } = this.sun.shadow;
    if (camera.right === reach) return;
    Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    camera.updateProjectionMatrix();
  }

  private applyAir(dt: number, eye: number): void {
    const { air, env, sea } = this;
    const u = env.uniforms;
    u.uSeason.value.set(...air.season);
    u.uSnow.value = air.snow * (1 - air.sea);
    u.uWet.value = air.wet * (1 - air.space);
    u.uWind.value.z = lerp(air.wind, 0.3, Math.max(air.space, air.sea));
    u.uRealm.value.set(air.space, air.sea);
    const haze = HAZE.always + air.mist * HAZE.mist + air.rain * HAZE.rain + air.storm * HAZE.storm + air.snowfall * HAZE.snow;
    u.uFog.value = lerp(lerp(haze, HAZE.space, air.space), HAZE.sea, air.sea);

    const clouds = sea.uniforms;
    const { depth } = this.passage;
    const veil = clamp((1 - smoothstep(0.35, 0.9, air.space)) * (1 - smoothstep(0.55, 0.85, air.sea)));
    clouds.uVeil.value = Math.max(veil, smoothstep(0, 0.35, depth));
    // Leaving for space the clouds fall away; diving, they rise and close overhead.
    const weather = air.mist * MIST_SWELL + air.storm * STORM_SWELL;
    const level = this.nestled * NESTLED + weather - air.space * FALLS_AWAY + Math.sin(clamp(air.sea) * Math.PI) * DIVE_SWELL;
    clouds.uSwell.value = lerp(level, eye + ENGULFED, depth);
    clouds.uAbove.value = smoothstep(0, CLEARS_WITHIN, eye + CLOUDS_LIE - clouds.uSwell.value);
    clouds.uPart.value = this.breach * SWELL;
    this.strike(dt);
  }

  private strike(dt: number): void {
    const flash = this.env.uniforms.uFlash;
    flash.value = damp(flash.value, 0, 5.5, dt);
    if (this.air.storm < 0.5) return;
    this.strikeIn -= dt;
    if (this.strikeIn > 0) return;
    this.strikeIn = lerp(2.6, 9, Math.random());
    const near = Math.random();
    flash.value = lerp(0.5, 1.25, near);
    this.events.thunder(lerp(2.4, 0.35, near), lerp(0.4, 1, near));
  }

  private applyWonders(dt: number, world: World): void {
    const { air, drifts, env } = this;
    const { wonders, season, space, sea } = air;
    const night = env.uniforms.uStars.value;
    const here = (1 - space) * (1 - sea);
    drifts.rain.set(air.rain * here);
    drifts.snow.set(air.snowfall * here);
    drifts.petals.set((season[0] * 0.75 + season[2]) * here * (1 - air.rain * 0.7));
    drifts.motes.set(Math.max((1 - air.rain) * (1 - air.snowfall) * (1 - night * 0.8) * 0.8 * here, space, sea * 0.8));
    drifts.bubbles.set(sea);
    this.fireflies.set(Math.max(wonders.fireflies, night * (season[1] + season[0] * 0.5) * 0.16 * here * (1 - air.rain)));
    this.butterflies.set(Math.max(wonders.butterflies, (1 - night) * (season[0] + season[1]) * 0.22 * (1 - air.rain)) * here);
    this.lanterns.set(Math.max(wonders.lanterns, sea * 0.4));
    this.meteors.set(wonders.meteors);
    this.fireworks.set(wonders.fireworks);
    this.fireworks.update();
    this.whale?.set(wonders.whale);
    this.whale?.update(dt, Math.max(space, sea));
    this.sky.aurora.value = wonders.aurora * (1 - air.overcast);
    this.sky.rainbow.value = wonders.rainbow * (1 - night);
    // By day nobody would see them move.
    const visible = night > DARK_ENOUGH || space > 0.5;
    const starry = world.starDrawing ?? world.starText;
    if ((visible || !starry) && this.stars.write(starry)) this.events.written();
    this.stars.update(dt);
  }
}
