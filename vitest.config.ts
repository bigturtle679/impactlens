import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['server/tests/**/*.test.ts', 'client/src/**/*.test.tsx'],
    testTimeout: 15000,
    coverage: {
      include: ['server/src/analysis/*.ts', 'shared/graph.ts'],
      thresholds: { lines: 80 },
    },
  },
});
