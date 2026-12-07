export const LOBBY_ORIGIN = 'https://game.yanchen.app';
export const GAME_ORIGIN = 'https://reversi.yanchen.app';
export const ENTRY = process.env.ENTRY === 'direct' ? 'direct' : 'card';

for (const name of ['PROD_EMAIL', 'PROD_PASSWORD', 'SCREENSHOT_DIR']) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}

export const ACCOUNT = { name: process.env.PROD_NAME ?? '黑白棋驗收', email: process.env.PROD_EMAIL };
export const PASSWORD = process.env.PROD_PASSWORD;
export const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR;
