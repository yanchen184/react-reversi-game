import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 預設建置給 GitHub Pages（/react-reversi-game/）；--mode worker 建置給 reversi.yanchen.app 的 Worker（根路徑，讀 .env.worker）
export default defineConfig(({ mode }) => ({
  base: mode === 'worker' ? '/' : '/react-reversi-game/',
  plugins: [react()],
  build: {
    outDir: mode === 'worker' ? 'build-worker' : 'build',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.js',
    include: ['src/**/*.test.{js,jsx}', 'server/**/*.test.js'],
  },
}));
