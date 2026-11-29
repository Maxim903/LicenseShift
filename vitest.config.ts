import { defineConfig } from 'vitest/config';

// Unit tests: simulator calculation engine (src/lib/simulator/) and data validation (src/lib/data/).
export default defineConfig({
  test: {
    include: ['src/lib/**/__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
