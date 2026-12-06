import { expect, test } from '@playwright/test';
import {
  BLACK, WHITE, countPieces, getGameResult, getOpponentColor, getValidMoves, isGameOver, makeMove,
} from '../src/utils/gameUtils.js';

const MAX_TURNS = 200;
const MAX_PLIES_BETWEEN_READS = 3;

const watchErrors = (page) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', (res) => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
  return errors;
};

const readState = (page) => page.evaluate(() => {
  const cells = [...document.querySelectorAll('.board .cell')];
  const colorOf = (cell) => {
    if (cell.querySelector('.piece.black')) return 'black';
    if (cell.querySelector('.piece.white')) return 'white';
    return null;
  };
  return {
    over: !!document.querySelector('.game-result'),
    canSkip: !!document.querySelector('.skip-button'),
    blackTurn: !!document.querySelector('.current-player.black'),
    board: Array.from({ length: 8 }, (_, r) => cells.slice(r * 8, r * 8 + 8).map(colorOf)),
    highlighted: cells.flatMap((cell, i) => (cell.classList.contains('valid-move') ? [i] : [])),
    counts: [...document.querySelectorAll('.player-count')].map((n) => Number(n.textContent)),
  };
});

const stateKey = (s) => `${JSON.stringify(s.board)}|${s.blackTurn}|${s.canSkip}|${s.over}`;
const sameBoard = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const legalIndexes = (board, player) => getValidMoves(board, player).map(({ row, col }) => row * 8 + col);

// 新盤面必須能由舊盤面經合法落子（含無步可下時跳過）得到
const reachable = (from, player, to, plies) => {
  if (sameBoard(from, to)) return true;
  if (plies === 0) return false;
  const moves = getValidMoves(from, player);
  if (moves.length === 0) return reachable(from, getOpponentColor(player), to, plies - 1);
  return moves.some(({ row, col }) => reachable(makeMove(from, row, col, player), getOpponentColor(player), to, plies - 1));
};

const expectRulesHold = (state) => {
  const player = state.blackTurn ? BLACK : WHITE;
  const { black, white } = countPieces(state.board);
  expect(state.counts, '畫面子數').toEqual([black, white]);
  if (state.over) {
    expect(isGameOver(state.board), '結算時雙方都無步可下').toBe(true);
    return;
  }
  expect(state.highlighted, '提示的位置等於合法步').toEqual(legalIndexes(state.board, player));
};

// 玩家每回合下第一個合法位置，電腦回合等待，直到出現結算；每個看到的盤面都對照規則
const playToEnd = async (page, { humanPlaysWhite, hasTouch }) => {
  let skips = 0;
  let plies = 0;
  let state = await readState(page);
  expectRulesHold(state);
  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    if (state.over) return { ...state, skips, plies };
    const humanTurn = humanPlaysWhite || state.blackTurn;
    // 無合法步時遊戲會在 1 秒後自動跳過，這裡只等待
    if (state.canSkip) {
      skips += 1;
    } else if (humanTurn && state.highlighted.length > 0) {
      const target = page.locator('.board .cell.valid-move').first();
      await (hasTouch ? target.tap() : target.click());
    }
    const previous = state;
    await expect.poll(async () => stateKey(await readState(page)), { timeout: 15_000 })
      .not.toBe(stateKey(previous));
    state = await readState(page);
    expectRulesHold(state);
    const mover = previous.blackTurn ? BLACK : WHITE;
    expect(reachable(previous.board, mover, state.board, MAX_PLIES_BETWEEN_READS), '盤面變化符合規則').toBe(true);
    if (!sameBoard(previous.board, state.board)) plies += 1;
  }
  throw new Error(`${MAX_TURNS} 回合內沒有結算`);
};

const expectResult = async (page, final, winnerLabels) => {
  const [black, white] = final.counts;
  expect(black + white).toBeGreaterThan(4);
  expect(black + white).toBeLessThanOrEqual(64);
  expect(getGameResult(final.board)).toBe(black === white ? 'tie' : (black > white ? BLACK : WHITE));
  const result = page.locator('.game-result');
  await expect(result).toContainText('遊戲結束！');
  if (black === white) await expect(result).toContainText('平局');
  else await expect(result.locator('.winner')).toHaveText(black > white ? winnerLabels.black : winnerLabels.white);
  await expect(page.getByRole('button', { name: '新遊戲' })).toBeVisible();
};

const expectNoHorizontalScroll = async (page) => {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
};

test('E2E-1 開啟遊戲：初始盤面、圖示與版面', async ({ page, request }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect(page).toHaveTitle('黑白棋 | React Reversi Game');
  await expect(page.getByText('單人對戰電腦 [中等]')).toBeVisible();
  await expect(page.locator('.cell')).toHaveCount(64);
  await expect(page.locator('.cell .piece')).toHaveCount(4);
  await expect(page.locator('.cell.valid-move')).toHaveCount(4);
  for (const file of ['favicon.ico', 'logo192.png', 'logo512.png', 'manifest.json']) {
    const href = await page.evaluate((name) => new URL(name, document.baseURI).href, file);
    expect((await request.get(href)).status(), file).toBe(200);
  }
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(icon).toBe('/react-reversi-game/favicon.ico');
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

for (const [value, label] of [['medium', '中等'], ['hard', '困難']]) {
  test(`E2E-2 對${label}電腦玩到結算`, async ({ page, hasTouch }) => {
    const errors = watchErrors(page);
    await page.goto('./');
    await page.locator('select').nth(1).selectOption(value);
    await expect(page.getByText(`單人對戰電腦 [${label}]`)).toBeVisible();
    const final = await playToEnd(page, { humanPlaysWhite: false, hasTouch });
    await expectResult(page, final, { black: '您（黑方）', white: '電腦（白方）' });
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });
}

test('E2E-3 雙人對戰玩到結算', async ({ page, hasTouch }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.locator('select').first().selectOption('pvp');
  await expect(page.getByText('雙人對戰', { exact: true }).first()).toBeVisible();
  const final = await playToEnd(page, { humanPlaysWhite: true, hasTouch });
  await expectResult(page, final, { black: '黑方', white: '白方' });
  expect(errors).toEqual([]);
});

test('E2E-4 地獄提示只在對電腦時顯示，切回電腦仍為地獄', async ({ page, hasTouch }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await page.locator('select').nth(1).selectOption('hell');
  await expect(page.locator('.hell-mode-warning')).toBeVisible();
  await expect(page.locator('.game-mode-display.hell-mode')).toHaveText('單人對戰電腦 [地獄級]');
  await page.locator('select').first().selectOption('pvp');
  await expect(page.locator('.hell-mode-warning')).toHaveCount(0);
  await expect(page.locator('.game-mode-display.hell-mode')).toHaveCount(0);
  await page.locator('select').first().selectOption('ai');
  await expect(page.locator('.game-mode-display.hell-mode')).toHaveText('單人對戰電腦 [地獄級]');
  const first = page.locator('.cell.valid-move').first();
  await (hasTouch ? first.tap() : first.click());
  await expect(page.locator('.thinking-hell')).toBeVisible();
  await expect(page.locator('.current-player.black')).toBeVisible({ timeout: 15_000 });
  expect(errors).toEqual([]);
});
