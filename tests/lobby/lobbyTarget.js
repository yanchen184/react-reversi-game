/**
 * 大廳帳號實測的固定位置：大廳（game-lobby 原始碼以 wrangler dev 執行）、黑白棋 Worker（server/，wrangler dev）、遊戲頁。
 * 大廳 cookie 不帶 Domain，遊戲頁也要開在 localhost 才會送出。
 * 大廳原始碼位置由環境變數 LOBBY_DIR 指定，該目錄要先 npm ci。
 */
export const LOBBY_DIR = process.env.LOBBY_DIR;
if (!LOBBY_DIR) throw new Error('請以環境變數 LOBBY_DIR 指定 game-lobby 原始碼目錄');
export const LOBBY_PORT = 18799;
export const LOBBY_ORIGIN = `http://localhost:${LOBBY_PORT}`;
export const API_PORT = 18793;
export const API_ORIGIN = `http://localhost:${API_PORT}`;
export const GAME_PORT = 14174;
export const GAME_ORIGIN = `http://localhost:${GAME_PORT}`;
export const GAME_BASE = `${GAME_ORIGIN}/react-reversi-game/`;
export const STATE_DIR = 'node_modules/.cache/lobby-ui';
export const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || 'docs/screenshots/lobby-sso';
