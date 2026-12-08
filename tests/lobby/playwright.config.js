import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import { API_ORIGIN, API_PORT, GAME_BASE, GAME_ORIGIN, GAME_PORT, LOBBY_DIR, LOBBY_ORIGIN, LOBBY_PORT, STATE_DIR } from './lobbyTarget.js';

// 每次執行用新的 Durable Object 資料夾，帳號與戰績從空的開始
const run = Date.now().toString(36);
const lobbyState = resolve(STATE_DIR, run, 'lobby');
const apiState = resolve(STATE_DIR, run, 'api');

export default defineConfig({
  testDir: '.',
  testMatch: '*.ui.js',
  timeout: 600_000,
  workers: 1,
  reporter: 'list',
  outputDir: `../../${STATE_DIR}/results`,
  use: {
    baseURL: GAME_BASE,
    actionTimeout: 30_000,
    viewport: { width: 1440, height: 900 },
    locale: 'zh-TW',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } },
  ],
  // 大廳 wrangler.toml 綁 custom domain，--local-upstream 讓 request.url 維持 localhost，才會套用大廳的 localhost 來源規則
  webServer: [
    {
      command: `npx wrangler dev --port ${LOBBY_PORT} --inspector-port 19239 --local-upstream localhost:${LOBBY_PORT} --persist-to "${lobbyState}"`,
      cwd: LOBBY_DIR,
      url: `${LOBBY_ORIGIN}/api/games`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run build:worker && npx wrangler dev --config server/wrangler.toml --port ${API_PORT} --inspector-port 19238 --persist-to "${apiState}" --var LOBBY_ORIGIN:${LOBBY_ORIGIN} --var ALLOWED_ORIGINS:${GAME_ORIGIN}`,
      cwd: '../..',
      url: `${API_ORIGIN}/api/me`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npx vite --host localhost --port ${GAME_PORT} --strictPort`,
      cwd: '../..',
      url: GAME_BASE,
      reuseExistingServer: false,
      env: { VITE_LOBBY_ORIGIN: LOBBY_ORIGIN, VITE_REVERSI_API: API_ORIGIN },
    },
  ],
});
