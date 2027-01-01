import { defineConfig } from 'vitest/config';

/** Drawn, heard or worn. What these do shows only in a browser, so the visits in `e2e` look after them. */
const NEEDS_A_BROWSER = [
  'src/main.ts',
  'src/site/{main,storefront}.ts',
  'src/site/living/living.ts',
  'src/app/{app,stage,graphics,sound,controls,guide,hands,story}.ts',
  'src/audio/{room,ambience}.ts',
  'src/creature/{creature,eye,flippers,garden,head,hull,neck,skin}.ts',
  'src/render/{clouds,depths,fullscreen,glsl,noise3d,paint,passes,pipeline,quilt,tone,veil}.ts',
  'src/voice/{microphone,phonon}.ts',
  'src/wonders/*.ts',
  'src/world/{drift,flower,forest,ground,keepsakes,meadow,pond,sky,stars,turf}.ts',
  'src/xr/{board,emulate,hands,headset,lettering}.ts',
  'src/**/*.worker.ts',
  'src/**/*.worklet.ts',
];

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['src/**/*.ts'],
      exclude: NEEDS_A_BROWSER,
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
