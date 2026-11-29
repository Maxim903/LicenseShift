import { defineConfig } from 'vitest/config';

// Unit tests for the pure calculation engine (src/lib/simulator/).
export default defineConfig({
  test: {
    include: ['src/lib/simulator/__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
