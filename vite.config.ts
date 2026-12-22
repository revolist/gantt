import { defineConfig, transformWithOxc } from 'vite';
import { optionalPdf } from './vite.optional-pdf';
import angular from '@analogjs/vite-plugin-angular';
import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => ({
  base: './',
  optimizeDeps: {
    // Revo UI entry points share one vendored Preact runtime. Keep them on
    // the same module graph so lazy controls can use that runtime's hooks.
    exclude: ['@revolist/ui'],
  },
  resolve: {
    ...(mode === 'angular' ? { mainFields: ['module'] } : {}),
  },
  plugins: [
    optionalPdf(),
    ...(mode === 'angular'
      ? [
          {
            name: 'angular-build-tsx',
            enforce: 'pre' as const,
            transform: (code: string, id: string) =>
              /\.tsx(?:\?|$)/.test(id)
                ? transformWithOxc(code, id, {
                    lang: 'tsx',
                    jsx: { runtime: 'automatic' },
                  })
                : undefined,
          },
          angular(),
        ]
      : []),
    react(),
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) =>
            tag.startsWith('revo-') || tag.startsWith('revogr-'),
        },
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
    exclude: ['tests/e2e/**'],
    server: { deps: { inline: true } },
  },
}));
