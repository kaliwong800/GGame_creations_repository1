import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 8192,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/playcanvas/')) return 'playcanvas';
        }
      }
    }
  },
  server: { host: '0.0.0.0' }
});
