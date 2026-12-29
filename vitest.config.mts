import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Unit tests cover pure, framework-agnostic logic only. Browser globals such as
    // `navigator` are mocked explicitly in each test.
    environment: 'node',
    // Some tests work for seconds (every size of a QR code, every level's solution). Vitest's 5 s
    // failed them, and with them the image (Dockerfile), on a computer that was busy.
    testTimeout: 30_000,
    include: ['src/**/*.test.ts'],
    // Every language's words, which a page loads when it shows the language.
    setupFiles: ['src/lib/i18n/test-words.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
