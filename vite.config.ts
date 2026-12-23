import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the build also runs from a subfolder such as GitHub Pages' /<repo>/
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
});
