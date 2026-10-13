import { defineConfig, loadEnv } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, '../..', ''), ...process.env };
  return {
    plugins: [react()],
    envDir: '../..',
    define: {
      __DEVELOPMENT_DEMO__: JSON.stringify(
        env.ASPNETCORE_ENVIRONMENT === 'Development' && env.Auth__EnableDevelopment === 'true',
      ),
    },
    server: { proxy: { '/api': env.PYXIS_PROXY_TARGET ?? 'http://127.0.0.1:5031' } },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      exclude: [...configDefaults.exclude, 'e2e/**'],
    },
  };
});
