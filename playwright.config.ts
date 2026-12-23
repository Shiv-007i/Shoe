import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 45_000,
  fullyParallel: true,
  // Every page draws real 3D, so a few at a time is quicker than many.
  workers: 4,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:4188',
    viewport: { width: 1440, height: 810 },
    launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: 'npx vite preview --port 4188 --strictPort', url: 'http://localhost:4188', reuseExistingServer: true },
});
