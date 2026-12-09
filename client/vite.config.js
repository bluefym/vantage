import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { '/api': { target: process.env.VITE_API_PROXY || 'http://localhost:4000', changeOrigin: true } },
  },
  build: { rollupOptions: { output: { manualChunks: { charts: ['recharts'] } } } },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
});
