import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type IUniform } from 'three';
import type { Env } from '../render/env';
import { CAUSTICS, EMPTY, ENV_UNIFORMS, NOISE, SKY } from '../render/glsl';

const FRAGMENT = /* glsl */ `
${ENV_UNIFORMS}
${NOISE}
${SKY}
${CAUSTICS}
uniform float uAurora;
uniform float uRainbow;
varying vec3 vDir;

vec3 sunAndGlow(vec3 d) {
  float s = dot(d, uTrueSun);
  float risen = smoothstep(-.06, .03, uTrueSun.y);
  float clear_ = clamp(dot(uSunColor, vec3(.3)), 0., 1.);
  float disc = smoothstep(.99955, .99975, s);
  float halo = pow(max(s, 0.), 900.) * .9 + pow(max(s, 0.), 90.) * .3 + pow(max(s, 0.), 12.) * .13;
  return uSunward * (disc * 9. + halo * 1.6) * risen * clear_;
}

vec3 moon(vec3 d) {
  float up = smoothstep(.05, .5, uStars);
  if (up <= 0.) return vec3(0.);
  vec3 right = normalize(cross(vec3(0., 1., 0.), uTrueMoon));
  vec3 top = cross(uTrueMoon, right);
  vec2 p = vec2(dot(d, right), dot(d, top)) / .036;
  float r = length(p);
  float front = step(0., dot(d, uTrueMoon));
  float disc = smoothstep(1., .965, r) * front;
  float halo = pow(max(dot(d, uTrueMoon), 0.), 260.) * .28 + pow(max(dot(d, uTrueMoon), 0.), 26.) * .07;
  vec3 light = vec3(.55, .7, 1.) * halo;
  if (disc > 0.) {
    vec3 n = vec3(p, sqrt(max(0., 1. - r * r)));
    float lit = smoothstep(-.15, .5, dot(n, normalize(vec3(-.55, .35, .75))));
    float maria = fbm2(p * 1.6 + 4.) * .5 + fbm2(p * 5. + 9.) * .25;
    light += mix(vec3(.62, .7, .84), vec3(1., .98, .92), smoothstep(.28, .5, maria)) * disc * (lit * 1.5 + .03);
  }
  return light * up;
}

/** The faint river of far stars. The near ones are real points, drawn elsewhere. */
vec3 milkyWay(vec3 d) {
  if (uStars <= 0.) return vec3(0.);
  vec3 pole = normalize(vec3(.62, .34, -.44));
  float off = dot(d, pole);
  float dust = fbm3(d * 3.4 + 3.);
  float fine = fbm3(d * 11. + 9.);
  float bent = off + (dust - .5) * .16;
  float core = exp(-bent * bent * 15.), wide = exp(-off * off * 4.5);
  // Dust lies along the river, so its noise is stretched that way.
  vec3 across = normalize(vec3(-.44, 0., -.62)), along = cross(pole, across);
  float lane = smoothstep(.4, .62, fbm3(vec3(dot(d, across) * 3.4, dot(d, along) * 3.4, bent * 13.) + 21.)) * exp(-bent * bent * 44.);
  float body = (wide * .34 + core * .8) * mix(.2, 1.5, fine) * mix(.4, 1.3, dust) * (1. - lane * .85);
  vec3 tint = mix(vec3(.3, .44, .74), vec3(.8, .77, .86), core * smoothstep(.35, .75, dust));
  // Thick air near the horizon hides it, except in space where there is none.
  float seen = mix(smoothstep(-.01, .3, d.y), 1., uRealm.x);
  return tint * body * .15 * uStars * seen;
}

vec3 aurora(vec3 d) {
  if (uAurora < .01 || d.y < .04) return vec3(0.);
  vec3 sum = vec3(0.);
  float jitter = hash12(gl_FragCoord.xy);
  for (int i = 0; i < 22; i++) {
    float h = 1. + (float(i) + jitter) * .055;
    vec3 p = d * (h / (d.y + .22));
    vec2 q = p.xz * .85 + vec2(uTime * .012, uTime * .02);
    float bend = noise2(q * .9) * 2.4 + noise2(q * 2.3 + 8.) * .8;
    float curtain = pow(1. - abs(fract(q.x * .42 + bend * .55) * 2. - 1.), 9.);
    float ray = .45 + .55 * noise2(vec2(q.x * 26. + bend * 9., uTime * .35));
    float t = float(i) / 22.;
    vec3 tint = mix(vec3(.1, .95, .52), vec3(.16, .55, .9), smoothstep(.15, .6, t));
    tint = mix(tint, vec3(.85, .25, .5), smoothstep(.62, 1., t));
    sum += tint * curtain * ray * exp(-t * 2.3) * .16;
  }
  return sum * smoothstep(.04, .3, d.y) * uAurora;
}

vec3 rainbow(vec3 d) {
  if (uRainbow < .01) return vec3(0.);
  float angle = degrees(acos(clamp(dot(d, -normalize(vec3(uTrueSun.x, uTrueSun.y * .35, uTrueSun.z))), -1., 1.)));
  float x = (angle - 38.5) / 4.6;
  float x2 = (57.5 - angle) / 7.;
  vec3 bow = vec3(0.);
  for (int k = 0; k < 2; k++) {
    float v = k == 0 ? x : x2;
    vec3 c = clamp(vec3(1.5) - abs(vec3(v) * 4. - vec3(3.3, 2.1, .9)), 0., 1.);
    bow += c * c * smoothstep(0., .12, v) * smoothstep(1.05, .85, v) * (k == 0 ? 1. : .3);
  }
  return bow * .42 * uRainbow * smoothstep(-.05, .1, d.y);
}

vec3 nebula(vec3 d) {
  vec3 q = d * 2.1 + vec3(3., 0., 1.);
  float warp = fbm3(q * 1.3);
  float gas = fbm3(q * 1.9 + warp * 1.7);
  float fine = fbm3(d * 9. + warp * 3.);
  float cloud = smoothstep(.42, .82, gas * .8 + fine * .26);
  float dark = smoothstep(.4, .68, fbm3(q * 2.7 + 14.));
  vec3 tint = mix(vec3(.32, .07, .42), vec3(.05, .36, .5), smoothstep(.35, .65, warp));
  tint = mix(tint, vec3(.95, .42, .2), smoothstep(.62, .8, gas) * .6);
  return tint * cloud * (1. - dark * .7) * .34;
}

/** A disc of the sky as a ball: xy across its face, z its depth, w distance from its centre. */
vec4 ball(vec3 d, vec3 at, float size) {
  vec3 right = normalize(cross(vec3(0., 1., 0.), at)), top = cross(at, right);
  vec2 p = vec2(dot(d, right), dot(d, top)) / sin(size);
  float r = length(p) + (dot(d, at) < 0. ? 99. : 0.);
  return vec4(p, sqrt(max(0., 1. - r * r)), r);
}

/** The world the island came from, still turning. */
vec3 homeWorld(vec3 d, inout float behind) {
  const vec3 at = vec3(.6245, .0892, -.7759);
  vec4 b = ball(d, at, .4);
  vec3 right = normalize(cross(vec3(0., 1., 0.), at)), top = cross(at, right);
  vec3 n = normalize(right * b.x + top * b.y - at * b.z);
  float day = smoothstep(-.12, .35, dot(n, uTrueSun));
  float edge = b.w - 1.;
  vec3 air = vec3(.25, .6, 1.) * (exp(-max(edge, 0.) * 24.) * .75) * step(0., edge) * smoothstep(-.35, .5, dot(n, uTrueSun));
  if (edge > 0.) return air;
  behind = 0.;
  float a = uTime * .006;
  vec3 g = vec3(n.x * cos(a) - n.z * sin(a), n.y, n.x * sin(a) + n.z * cos(a));
  float land = fbm3(g * 2.3 + 1.7) + (fbm3(g * 7.) - .5) * .3;
  float shore = smoothstep(.5, .525, land);
  vec3 sea_ = mix(vec3(.012, .07, .17), vec3(.03, .22, .3), smoothstep(.4, .5, land));
  vec3 soil = mix(vec3(.1, .22, .07), vec3(.42, .34, .19), smoothstep(.55, .72, land));
  soil = mix(soil, vec3(.85), smoothstep(.72, .86, abs(g.y) + (land - .5) * .3));
  vec3 c = mix(sea_, soil, shore);
  float swirl = fbm3(g * 3.1 + vec3(fbm3(g * 4.) * 1.6, 0., uTime * .004));
  c = mix(c, vec3(.74, .78, .82), smoothstep(.52, .76, swirl) * .86);
  float glint = pow(max(dot(reflect(d, n), uTrueSun), 0.), 40.) * (1. - shore) * .5;
  float cities = step(.93, noise3(g * 60.)) * shore * smoothstep(.45, .6, noise3(g * 5.)) * (1. - day);
  float haze = pow(1. - b.z, 3.);
  return c * day * .92 + glint * day + vec3(1., .66, .28) * cities * .9 + vec3(.25, .55, 1.) * haze * day * .9;
}

vec3 ringedWorld(vec3 d, inout float behind) {
  const vec3 at = vec3(-.6614, .4851, -.5719);
  vec4 b = ball(d, at, .085);
  float tilt = .32;
  vec2 p = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * b.xy;
  vec2 ring = vec2(p.x, p.y * 4.2);
  float r = length(ring);
  float inFront = step(p.y, 0.);
  float band = smoothstep(1.32, 1.36, r) * smoothstep(2.35, 2.28, r) * (.55 + .45 * noise2(vec2(r * 26., 1.))) * (1. - .85 * smoothstep(.04, .0, abs(r - 1.95)));
  vec3 rings = vec3(.82, .7, .55) * band * .75;
  if (b.w > 9.) return vec3(0.);
  if (b.w > 1.) { behind *= 1. - band * .8; return rings; }
  vec3 n = vec3(p, b.z);
  float lit = smoothstep(-.1, .8, dot(n, normalize(vec3(.35, .35, .8))));
  float stripes = noise2(vec2(p.y * 11. + noise2(p * 5.) * .8, 3.)) * .6 + noise2(vec2(p.y * 27., 8.)) * .4;
  vec3 c = mix(vec3(.72, .5, .32), vec3(.95, .84, .66), stripes) * lit;
  behind = 0.;
  return mix(c, rings, band * inFront);
}

/** Looking up at the underside of the sea. */
vec3 surface(vec3 d) {
  if (d.y < .02) return vec3(0.);
  vec2 p = d.xz / d.y;
  float far = exp(-dot(p, p) * .16);
  float light = caustic(p * 5. + uTime * .05) * .5 + caustic(p * 2.1 + 9.) * .5;
  float sunward = pow(max(dot(d, uTrueSun), 0.), 14.);
  return vec3(.55, 1., .92) * far * (light * .32 + sunward * (.9 + light * .6));
}

vec3 skyward(vec3 d) {
  float sky_ = 1. - max(uRealm.x, uRealm.y);
  vec3 below = mix(uCloudShade, uCloudLit, .55);
  // Well below the horizon there is nothing but cloud, and nothing to work out.
  if (sky_ >= 1. && d.y < -.09) return below;
  vec3 color = skyBase(d);
  if (sky_ > .01) color += (milkyWay(d) + aurora(d) + moon(d) + sunAndGlow(d) + rainbow(d)) * sky_;
  color = mix(color, below, smoothstep(-.005, -.09, d.y) * sky_);
  if (uRealm.x > .01) {
    float behind = 1.;
    vec3 worlds = homeWorld(d, behind) + ringedWorld(d, behind);
    float s = dot(d, uTrueSun);
    vec3 star = vec3(1., .93, .82) * (smoothstep(.9993, .9996, s) * 12. + pow(max(s, 0.), 700.) * 1.6 + pow(max(s, 0.), 40.) * .16);
    color += (nebula(d) * behind + worlds + star) * uRealm.x;
  }
  if (uRealm.y > .01) color += surface(d) * uRealm.y;
  return color;
}

void main() {
  vec3 d = normalize(vDir);
  vec3 color = skyward(d);
  if (uFlash > .002) color += vec3(.7, .82, 1.) * uFlash * (.25 + .4 * noise3(d * 5.));
  gl_FragColor = vec4(color, ${EMPTY.toFixed(1)});
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;


export class Sky {
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  readonly aurora = { value: 0 } satisfies IUniform;
  readonly rainbow = { value: 0 } satisfies IUniform;

  constructor(env: Env) {
    const material = new ShaderMaterial({
      name: 'sky',
      side: BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
          gl_Position = p.xyww;
        }`,
      fragmentShader: FRAGMENT,
    });
    Object.assign(material.uniforms, env.uniforms, { uAurora: this.aurora, uRainbow: this.rainbow });
    this.mesh = new Mesh(new SphereGeometry(1, 48, 32), material);
    this.mesh.name = 'sky';
    this.mesh.frustumCulled = false;
    // After everything solid, which saves working out the sky behind it.
    this.mesh.renderOrder = 10;
  }
}
