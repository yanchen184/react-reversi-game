/**
 * 正式站驗收：game.yanchen.app 登入 → 點黑白棋卡片 → reversi.yanchen.app 以大廳身分完整對局 → 登出。
 * 用 PROD_EMAIL／PROD_PASSWORD 這個已存在的正式大廳帳號從畫面登入；acceptance.json 與截圖不含 email。
 * ENTRY=direct 時不點卡片、直接開遊戲網址（卡片仍是整備中時使用）。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ACCOUNT, ENTRY, GAME_ORIGIN, LOBBY_ORIGIN, PASSWORD, SCREENSHOT_DIR } from './prodTarget.js';

const panel = (page) => page.getByTestId('lobby-match');
const board = (page) => page.getByTestId('lobby-board');
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = (values) => ({ count: values.length, minMs: Math.min(...values), medianMs: median(values), maxMs: Math.max(...values) });

test('PROD-UI 黑白棋正式站：大廳登入、點卡片、完整對局、登出', async ({ page, context }, testInfo) => {
  const project = testInfo.project.name;
  const { hasTouch, viewport } = testInfo.project.use;
  const dir = `${SCREENSHOT_DIR}/${project}`;
  mkdirSync(dir, { recursive: true });
  const shot = async (target, name, mask = []) => {
    await target.waitForTimeout(500);
    await target.screenshot({ path: `${dir}/${name}.png`, fullPage: true, mask });
  };
  const evidence = { project, viewport, entry: ENTRY, lobby: LOBBY_ORIGIN, game: GAME_ORIGIN, account: ACCOUNT.name, at: new Date().toISOString(), checks: {} };
  const { checks } = evidence;

  // 1. 大廳登入
  await page.goto(LOBBY_ORIGIN);
  await expect(page.locator('#login-link')).toBeVisible();
  await shot(page, '01-lobby-signed-out');
  await page.locator('#login-link').click();
  await expect(page).toHaveURL(/\/login(\.html)?\?return=/);
  await page.locator('#form-login input[name=email]').fill(ACCOUNT.email);
  await page.locator('#form-login input[name=password]').fill(PASSWORD);
  await shot(page, '02-lobby-login', [page.locator('#form-login input[name=email]')]);
  await page.locator('#form-login button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  await expect(page.locator('#account-name')).toHaveText(ACCOUNT.name);
  checks.login = { lobbyName: await page.locator('#account-name').textContent(), landed: page.url() };

  // 2. 黑白棋卡片
  const card = page.locator('article.card[data-id=reversi]');
  await card.scrollIntoViewIfNeeded();
  checks.card = { status: (await card.locator('.status').textContent())?.trim() };
  await shot(page, '03-lobby-card');
  let game;
  if (ENTRY === 'card') {
    const play = card.locator('a[data-game=reversi]');
    await expect(play).toHaveAttribute('href', `${GAME_ORIGIN}/`);
    const popup = context.waitForEvent('page');
    if (hasTouch) await play.tap();
    else await play.click();
    game = await popup;
  } else {
    game = await context.newPage();
    await game.goto(`${GAME_ORIGIN}/`);
  }
  await game.waitForLoadState();
  checks.entry = { url: game.url() };
  expect(new URL(game.url()).origin).toBe(GAME_ORIGIN);

  // 3. 以大廳身分進入
  await expect(panel(game)).toHaveAttribute('data-status', 'signed-in', { timeout: 20000 });
  await expect(game.getByTestId('lobby-player-name')).toHaveValue(ACCOUNT.name);
  await expect(game.getByTestId('lobby-player-name')).toHaveAttribute('readonly', '');
  const statsBefore = await game.getByTestId('lobby-stats').textContent();
  await shot(game, '04-game-signed-in');
  checks.identity = { playerName: await game.getByTestId('lobby-player-name').inputValue(), statsBefore };

  // 4. 完整對局：從畫面點到終局
  await game.getByTestId('lobby-difficulty').selectOption('easy');
  const started = game.waitForResponse((res) => res.url() === `${GAME_ORIGIN}/api/matches`);
  await game.getByTestId('lobby-new-game').click();
  expect((await started).status()).toBe(200);
  await expect(board(game)).toHaveAttribute('data-match-status', 'playing');
  await shot(game, '05-match-started');
  const timings = [];
  while ((await board(game).getAttribute('data-match-status')) === 'playing') {
    const target = game.locator('.lobby-board .cell.valid-move').first();
    await expect(target).toBeVisible();
    const response = game.waitForResponse((res) => res.url().endsWith('/api/matches/current/moves'));
    const at = Date.now();
    if (hasTouch) await target.tap();
    else await target.click();
    expect((await response).status()).toBe(200);
    timings.push(Date.now() - at);
    if (timings.length === 8) await shot(game, '06-mid-game');
  }
  await expect(board(game)).toHaveAttribute('data-match-status', 'finished');
  const result = game.getByTestId('lobby-result');
  await expect(result).toBeVisible();
  const statsAfter = await game.getByTestId('lobby-stats').textContent();
  const playedBefore = Number(statsBefore.match(/(\d+) 局/)[1]);
  expect(Number(statsAfter.match(/(\d+) 局/)[1])).toBe(playedBefore + 1);
  const noHorizontalScroll = await game.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(noHorizontalScroll).toBe(true);
  await shot(game, '07-game-finished');
  checks.fullGame = { clickedMoves: timings.length, moveResponse: summary(timings), outcome: await result.getAttribute('data-outcome'), resultText: (await result.textContent())?.trim(), statsAfter, noHorizontalScroll };

  // 5. 登出：遊戲內登出清掉大廳 session，大廳首頁回到未登入
  await game.getByTestId('lobby-logout-button').click();
  await expect(panel(game)).toHaveAttribute('data-status', 'signed-out');
  await game.reload();
  await expect(panel(game)).toHaveAttribute('data-status', 'signed-out');
  await shot(game, '08-game-logged-out');
  const session = await game.evaluate(async (url) => (await fetch(url, { credentials: 'include' })).json(), `${LOBBY_ORIGIN}/api/session`);
  expect(session.user ?? null).toBeNull();
  await page.reload();
  await expect(page.locator('#login-link')).toBeVisible();
  await shot(page, '09-lobby-logged-out');
  checks.logout = { lobbySessionUser: session.user ?? null, lobbyShowsLogin: true };

  writeFileSync(`${dir}/acceptance.json`, `${JSON.stringify(evidence, null, 2)}\n`);
});
