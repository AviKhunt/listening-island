/** Everything that can be downloaded, pinned to an exact version so that it can never change underfoot. */
export interface ModelInfo {
  readonly repo: string;
  readonly revision: string;
  /** What the visitor is told before they agree to it. */
  readonly megabytes: number;
  /** Files that the model library does not know, which are fetched by hand and are needed as much as the others. */
  readonly apart?: readonly string[];
  /** What one of those files was before. Whoever still has it gets the new one without being asked again. */
  readonly before?: readonly string[];
}

export const MODELS = {
  // The one file apart is the voice it speaks with: old, deep and slow by nature, so that little has to be done to it.
  voice: { repo: 'onnx-community/phonon-31m-en-ONNX', revision: '4f0cda7c60dddb4862d0e68ff9ff60c32ffdc9f4', megabytes: 42, apart: ['voices/xO8xQo3BrB8FuI6J.bin'], before: ['voices/qIxlZ7Ei8KvWlyQH.bin'] },
  hearing: { repo: 'onnx-community/moonshine-base-ONNX', revision: 'b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad', megabytes: 67 },
  instinct: { repo: 'Xenova/all-MiniLM-L6-v2', revision: '751bff37182d3f1213fa05d7196b954e230abad9', megabytes: 24 },
  mind: { repo: 'LiquidAI/LFM2.5-1.2B-Instruct-ONNX', revision: '10f72e70abf67ac0fd7ebf15bc5854726891d864', megabytes: 764 },
} as const satisfies Record<string, ModelInfo>;

export type ModelName = keyof typeof MODELS;
/** Whatever can be downloaded: a model, or the program itself. */
export type Fetchable = ModelName | 'program';

/** Where the model library keeps its files in the browser. */
export const MODEL_CACHE = 'transformers-cache';
