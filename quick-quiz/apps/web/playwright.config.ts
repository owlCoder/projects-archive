import { defineConfig } from '@playwright/test';
const databaseUrl = process.env.PLAYWRIGHT_DATABASE_URL ?? process.env.DATABASE_URL ?? 'postgresql://quickquiz:quickquiz@localhost:5433/quickquiz?schema=public';
export default defineConfig({
  testDir: './e2e', timeout: 30_000, fullyParallel: false, retries: 0,
  use: { baseURL: 'http://127.0.0.1:5173', trace: 'retain-on-failure' },
  webServer: [
    { command: `DATABASE_URL='${databaseUrl}' pnpm --filter @quick-quiz/api exec tsx src/server.ts`, url: 'http://127.0.0.1:3001/api/v1/health', reuseExistingServer: true, timeout: 30_000 },
    { command: 'pnpm --filter @quick-quiz/web exec vite --host 127.0.0.1 --port 5173', url: 'http://127.0.0.1:5173/admin', reuseExistingServer: true, timeout: 30_000 }
  ]
});
