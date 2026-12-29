import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// default: the public demo, database in the browser. server: for the Worker. single: the demo as one HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'server' ? 'dist' : mode === 'single' ? 'dist-single' : 'dist-demo', chunkSizeWarningLimit: 2500 },
}));
