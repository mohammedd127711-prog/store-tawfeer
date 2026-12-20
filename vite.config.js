
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/store-tawfeer/',
  plugins: [
    react(),
    {
      name: 'github-pages-spa-fallback',
      generateBundle(_, bundle) {
        const index = bundle['index.html'];
        if (index && index.type === 'asset') {
          this.emitFile({
            type: 'asset',
            fileName: '404.html',
            source: index.source,
          });
        }
      },
    },
  ],
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
});

