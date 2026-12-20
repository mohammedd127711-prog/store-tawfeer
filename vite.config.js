import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/store-tawfeer/',
  plugins: [
    react(),
    {
      name: 'github-pages-admin-fallback',
      closeBundle() {
        copyFileSync(resolve('dist/index.html'), resolve('dist/404.html'));
        copyFileSync(resolve('robots.txt'), resolve('dist/robots.txt'));
        copyFileSync(resolve('sitemap.xml'), resolve('dist/sitemap.xml'));
      }
    }
  ],
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' }
});
