import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

// Link previews need a full address. Vercel says what it is while building.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '';

// Relative paths, so the build also works from a sub-folder such as GitHub Pages.
export default defineConfig({
  plugins: [react(), { name: 'site-address', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE%', site) } }],
  base: './',
  // Three.js alone is larger than the default warning. Rapier is split out and loads only for the kick.
  build: { target: 'es2022', chunkSizeWarningLimit: 1300 },
  // The preview, and so every test, runs under the live site's security rules.
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])) },
});
