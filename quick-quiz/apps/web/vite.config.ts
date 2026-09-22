import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const tapizFontsCss = fileURLToPath(new URL('../../node_modules/@tapizlabs/ui/dist/fonts.css', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@tapizlabs/ui/fonts.css': tapizFontsCss,
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
