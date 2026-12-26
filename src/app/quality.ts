/** How much work each frame may do. Chosen once from the device, then trimmed live. */
export interface Quality {
  readonly name: 'high' | 'medium' | 'low' | 'simple' | 'headset';
  /** The most pixels to draw, however large the window is. */
  readonly pixels: number;
  readonly samples: number;
  /** Marched through step by step, or laid out as a few soft layers of mesh, which costs far less. */
  readonly clouds: 'marched' | 'layered';
  readonly cloudScale: number;
  readonly cloudSteps: number;
  /** Blades per metre of meadow, and blades in the thick turf round the visitor. */
  readonly meadow: number;
  readonly turf: number;
  readonly shadowSize: number;
  /** Shadows are drawn again once in so many pictures. The sun is in no hurry. */
  readonly shadowsEvery: number;
  /** Share of the triangles in the ground, the layered clouds and the moss on its head. */
  readonly mesh: number;
  /** Share of the leaves on the trees. Fewer of them are larger. */
  readonly leaves: number;
  /** Share of rain, snow and dust to draw. */
  readonly drift: number;
  /** Size of a sculpting cell in metres. */
  readonly detail: number;
}

export const QUALITIES: Record<Quality['name'], Quality> = {
  high: { name: 'high', pixels: 2_800_000, samples: 4, clouds: 'marched', cloudScale: 0.5, cloudSteps: 72, meadow: 26, turf: 80000, shadowSize: 2048, shadowsEvery: 1, mesh: 1, leaves: 1, drift: 1, detail: 0.14 },
  medium: { name: 'medium', pixels: 1_500_000, samples: 2, clouds: 'marched', cloudScale: 0.42, cloudSteps: 56, meadow: 14, turf: 42000, shadowSize: 1536, shadowsEvery: 2, mesh: 1, leaves: 1, drift: 0.65, detail: 0.16 },
  low: { name: 'low', pixels: 900_000, samples: 0, clouds: 'layered', cloudScale: 0.34, cloudSteps: 42, meadow: 6, turf: 16000, shadowSize: 1024, shadowsEvery: 3, mesh: 0.6, leaves: 1, drift: 0.35, detail: 0.2 },
  // For computers that draw on the processor, where every triangle counts.
  simple: { name: 'simple', pixels: 230_000, samples: 0, clouds: 'layered', cloudScale: 0.34, cloudSteps: 42, meadow: 2, turf: 2500, shadowSize: 512, shadowsEvery: 6, mesh: 0.2, leaves: 0.25, drift: 0.12, detail: 0.32 },
  // Starts out lush. The grass thins by itself when a headset cannot keep up.
  headset: { name: 'headset', pixels: 900_000, samples: 0, clouds: 'layered', cloudScale: 0.34, cloudSteps: 42, meadow: 13, turf: 46000, shadowSize: 1024, shadowsEvery: 3, mesh: 1, leaves: 1, drift: 0.5, detail: 0.18 },
};

export interface Screen {
  readonly width: number;
  readonly height: number;
  /** How many of its own pixels it has for each one of ours. */
  readonly ratio: number;
}

/** Pixels to draw for each pixel of the page: everything a small screen can show, and less on a large one. */
export function sharpness({ pixels }: Quality, { width, height, ratio }: Screen): number {
  return Math.min(ratio, Math.sqrt(pixels / Math.max(1, width * height)));
}

export interface Device {
  /** A headset that does its own drawing, twice for every picture. */
  readonly headset: boolean;
  readonly touch: boolean;
  readonly cores: number;
  /** What the graphics driver calls itself. */
  readonly gpu: string;
}

const SOFTWARE = /swiftshader|llvmpipe|software|basic render/i;
const STRONG = /apple m\d|rtx|radeon rx|radeon pro|arc a\d|geforce gtx 1[06-9]/i;
const WEAK = /intel.*(hd|uhd)|mali|adreno|powervr/i;

export function chooseQuality(device: Device): Quality['name'] {
  if (device.headset) return 'headset';
  if (SOFTWARE.test(device.gpu)) return 'simple';
  if (device.touch || WEAK.test(device.gpu) || device.cores <= 4) return device.touch && !/apple gpu/i.test(device.gpu) ? 'low' : 'medium';
  return STRONG.test(device.gpu) ? 'high' : 'medium';
}

const NEXT_DOWN: Readonly<Record<Quality['name'], Quality['name']>> = { high: 'medium', medium: 'low', low: 'simple', simple: 'simple', headset: 'headset' };

/** The next one down, for a graphics card that could not hold this one. */
export const lighter = (name: Quality['name']): Quality['name'] => NEXT_DOWN[name];
