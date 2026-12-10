import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
  test: {
    // `vitest run --mode targets` runs the balance rate targets instead of the unit suite.
    include: mode === 'targets' ? ['tests/targets/**/*.test.ts'] : ['tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: mode === 'targets' ? 120_000 : 5_000,
  },
}));
