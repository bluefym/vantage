import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Logic shared with the Android app.
const shared = path.resolve(import.meta.dirname, '../shared');

// Writes .br and .gz copies beside the built files, for server/src/lib/compress.js to serve.
function precompress() {
  let outDir;
  return {
    name: 'vantage-precompress',
    apply: 'build',
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle: () => {
      for (const name of fs.readdirSync(outDir, { recursive: true })) {
        const file = path.join(outDir, name);
        if (!/\.(js|css|svg)$/.test(name) || fs.statSync(file).size < 1400) continue;
        const data = fs.readFileSync(file);
        fs.writeFileSync(`${file}.br`, zlib.brotliCompressSync(data));
        fs.writeFileSync(`${file}.gz`, zlib.gzipSync(data, { level: 9 }));
      }
    },
  };
}

// `--mode mock` (npm run dev:mock) answers every API call from src/mocks/ for Artifacts and design review.
export default defineConfig(({ mode }) => ({
  define: mode === 'mock' ? { 'import.meta.env.VITE_MOCK': JSON.stringify('1') } : {},
  plugins: [react(), tailwindcss(), ...(mode === 'mock' ? [] : [precompress()])],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src'), '@shared': shared },
    // shared/ has no node_modules: its packages always come from this app.
    dedupe: ['react', 'react-dom', '@tanstack/react-query', 'zod', 'date-fns'],
  },
  server: {
    fs: { allow: [import.meta.dirname, shared] },
    port: 5173,
    proxy: { '/api': { target: process.env.VITE_API_PROXY || 'http://localhost:4000', changeOrigin: true } },
  },
  build: { rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom', 'react-dom/client', 'react-router-dom', '@tanstack/react-query'] } } } },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
}));
