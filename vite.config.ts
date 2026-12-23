import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative paths, so the build also works from a sub-folder such as GitHub Pages.
export default defineConfig({
  plugins: [react()],
  base: './',
  // Three.js alone is larger than the default warning. Rapier is split out and loads only for the kick.
  build: { target: 'es2022', chunkSizeWarningLimit: 1300 },
});
