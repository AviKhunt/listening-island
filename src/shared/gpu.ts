interface Gpu {
  requestAdapter(): Promise<{ readonly features: ReadonlySet<string> } | null>;
}

const NO_GPU = 'Needs a computer whose browser can run models on the graphics card, such as Chrome or Edge.';

/** Whether the graphics card can run half-precision models, which are half the size. */
export async function canUseGpu(): Promise<boolean> {
  const { gpu } = navigator as Navigator & { readonly gpu?: Gpu };
  if (!gpu) return false;
  try {
    const adapter = await gpu.requestAdapter();
    return adapter?.features.has('shader-f16') ?? false;
  } catch {
    return false;
  }
}

/** Why this device cannot run the language model, if it cannot. Phones would run out of memory. */
export async function whyNoMind(): Promise<string | null> {
  return matchMedia('(pointer: coarse)').matches || !(await canUseGpu()) ? NO_GPU : null;
}
