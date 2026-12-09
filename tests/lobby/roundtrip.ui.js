/**
 * 大廳帳號端對端實測：大廳原始碼（LOBBY_DIR，wrangler dev）＋黑白棋 Worker 與 Durable Object（wrangler dev）＋真實畫面。
 * 每個 project（桌機、手機）的截圖與 roundtrip.json 寫到 SCREENSHOT_DIR/<project>。
 */
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { BLACK, getValidMoves } from '../../src/utils/gameUtils.js';
import { API_ORIGIN, GAME_BASE, LOBBY_DIR, LOBBY_ORIGIN, SCREENSHOT_DIR } from './lobbyTarget.js';

const PASSWORD = process.env.LOBBY_TEST_PASSWORD ?? `Test-${randomUUID()}`;
const lobbyCommit = () => execFileSync('git', ['-C', LOBBY_DIR, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

let shotDir = SCREENSHOT_DIR;
let tapCells = false;

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shotDir}/${name}.png`, fullPage: true });
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = (values) => ({ count: values.length, minMs: Math.min(...values), medianMs: median(values), maxMs: Math.max(...values) });

const panel = (page) => page.getByTestId('lobby-match');
const board = (page) => page.getByTestId('lobby-board');

/** 大廳登入頁註冊；大廳只導回同源或已登記的 https 遊戲來源，本機的 http 遊戲頁會停在大廳首頁，之後自行回到遊戲。 */
async function registerOnLobby(page, user, shotName) {
  await expect(page).toHaveURL(/\/login(\.html)?\?return=/);
  await page.locator('#tab-register').click();
  const form = page.locator('#form-register');
  await form.locator('input[name=name]').fill(user.name);
  await form.locator('input[name=email]').fill(user.email);
  await form.locator('input[name=password]').fill(PASSWORD);
  if (shotName) await shot(page, shotName);
  await form.locator('button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

async function openLobbyMode(page) {
  await page.goto(GAME_BASE);
  await expect(panel(page)).not.toHaveAttribute('data-status', 'loading');
}

/** 從遊戲頁用瀏覽器的大廳 cookie 讀大廳 API（跟 SDK 一樣走 CORS + credentials）。 */
const lobbyGet = (page, path) =>
  page.evaluate(async (url) => {
    const response = await fetch(url, { credentials: 'include' });
    return { status: response.status, body: await response.json() };
  }, `${LOBBY_ORIGIN}${path}`);

async function ticketOf(page, aud = 'reversi') {
  const { status, body } = await lobbyGet(page, `/api/ticket?aud=${aud}`);
  expect(status).toBe(200);
  return body.ticket;
}

/** 從遊戲頁直接打服務端，authorization 由測試指定。 */
const apiCall = (page, path, { authorization, method = 'GET', body } = {}) =>
  page.evaluate(
    async ({ url, authorization, method, body }) => {
      const headers = {};
      if (authorization) headers.authorization = authorization;
      if (body !== undefined) headers['content-type'] = 'application/json';
      const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    },
    { url: `${API_ORIGIN}${path}`, authorization, method, body },
  );

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const decodePart = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

function tamperSignature(ticket) {
  const [header, payload, signature] = ticket.split('.');
  const flipped = (signature[5] === 'A' ? 'B' : 'A');
  return `${header}.${payload}.${signature.slice(0, 5)}${flipped}${signature.slice(6)}`;
}

function tamperPayload(ticket, changes) {
  const [header, payload, signature] = ticket.split('.');
  return `${header}.${b64url({ ...decodePart(payload), ...changes })}.${signature}`;
}

function unknownKid(ticket) {
  const [header, payload, signature] = ticket.split('.');
  return `${b64url({ ...decodePart(header), kid: 'not-a-lobby-key' })}.${payload}.${signature}`;
}

async function pressCell(target) {
  if (tapCells) await target.tap();
  else await target.click();
}

/** 從真實畫面點（手機為觸控）第一個可下的位置，直到這局結束；每一步都等服務端回應並記下耗時。 */
async function playToEnd(page, shotEvery) {
  const timings = [];
  const target = page.locator('.lobby-board .cell.valid-move').first();
  const finished = page.locator('[data-testid="lobby-board"]:not([data-match-status="playing"])');
  for (;;) {
    await expect(target.or(finished)).toBeVisible();
    if (!(await target.isVisible())) break;
    const response = page.waitForResponse((res) => res.url().endsWith('/api/matches/current/moves'));
    const started = Date.now();
    await pressCell(target);
    expect((await response).status()).toBe(200);
    timings.push(Date.now() - started);
    if (shotEvery && timings.length === shotEvery) await shot(page, '06-mid-game');
  }
  return timings;
}

/** 頁面沒有橫向捲動。 */
const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('LOBBY-UI 黑白棋大廳帳號：登入、完整對局、身分權限、錯票、登出', async ({ browser }, testInfo) => {
  const project = testInfo.project.name;
  const RUN = `${Date.now().toString(36)}-${project}`;
  const { viewport, isMobile, hasTouch } = testInfo.project.use;
  shotDir = `${SCREENSHOT_DIR}/${project}`;
  tapCells = Boolean(hasTouch);
  mkdirSync(shotDir, { recursive: true });
  const evidence = { run: RUN, project, viewport, lobby: { origin: LOBBY_ORIGIN, source: 'game-lobby（wrangler dev）', commit: lobbyCommit() }, api: { origin: API_ORIGIN, source: 'server/（wrangler dev，Worker＋Durable Object）' }, checks: {} };
  const { checks } = evidence;
  const ming = { name: '阿明', email: `ming-${RUN}@example.test` };
  const mei = { name: '小美', email: `mei-${RUN}@example.test` };

  const contextA = await browser.newContext({ viewport, isMobile, hasTouch });
  const page = await contextA.newPage();

  // 1. 網站根目錄（大廳卡片的連結）預設大廳帳號對戰；本機對戰記在 #local
  await page.goto('');
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-out');
  await page.getByTestId('mode-local').click();
  await expect(page).toHaveURL(/#local$/);
  await page.reload();
  await expect(page.getByTestId('mode-local')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, '01-local-mode');
  await page.getByTestId('mode-lobby').click();
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-out');
  expect(new URL(page.url()).hash).toBe('');
  await shot(page, '02-lobby-signed-out');
  // 未登入 → 大廳註冊 → 回到大廳帳號對戰
  await page.getByTestId('lobby-login-button').click();
  await registerOnLobby(page, ming, '03-lobby-register');
  checks.returnTarget = { requested: GAME_BASE, landed: page.url(), lobbyHome: page.url() === `${LOBBY_ORIGIN}/` };
  expect(checks.returnTarget.lobbyHome).toBe(true);
  await openLobbyMode(page);
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('lobby-player-name')).toHaveValue(ming.name);
  await expect(page.getByTestId('lobby-player-name')).toHaveAttribute('readonly', '');
  await expect(page.getByTestId('lobby-stats')).toHaveText('戰績：0 局 0 勝 0 敗 0 和');
  await shot(page, '04-signed-in');
  const session = await lobbyGet(page, '/api/session');
  checks.login = { lobbySession: session.body.user?.name, playerName: await page.getByTestId('lobby-player-name').inputValue() };

  // 2. 開局 → 下幾步 → 重新整理仍是同一局（狀態存在服務端）
  await page.getByTestId('lobby-difficulty').selectOption('easy');
  const started = page.waitForResponse((res) => res.url().endsWith('/api/matches'));
  await page.getByTestId('lobby-new-game').click();
  expect((await started).status()).toBe(200);
  await expect(board(page)).toHaveAttribute('data-match-status', 'playing');
  await expect(page.getByTestId('lobby-turn')).toHaveText('你執黑先下，點有小圓點的格子落子。');
  await shot(page, '05-match-started');
  const firstMove = page.waitForResponse((res) => res.url().endsWith('/api/matches/current/moves'));
  // 伺服器回應延遲時：狀態列顯示思考中、按鈕停用、棋盤不可再點
  await page.route(`${API_ORIGIN}/api/matches/current/moves`, async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.continue(); });
  await pressCell(page.locator('.lobby-board .cell.valid-move').first());
  await expect(page.getByTestId('lobby-turn')).toHaveText('電腦思考中…');
  await expect(page.getByTestId('lobby-resign')).toBeDisabled();
  await expect(page.locator('.lobby-board .cell.valid-move')).toHaveCount(0);
  checks.thinkingState = { text: '電腦思考中…', resignDisabled: true, validMovesWhileBusy: 0 };
  expect((await firstMove).status()).toBe(200);
  await page.unroute(`${API_ORIGIN}/api/matches/current/moves`);
  // 電腦回應後：狀態列寫出電腦落子座標，棋盤紅點標在同一格
  await expect(page.getByTestId('lobby-turn')).toHaveText(/^電腦下在 [A-H][1-8]/);
  const aiCoord = (await page.getByTestId('lobby-turn').textContent()).match(/[A-H][1-8]/)[0];
  await expect(page.locator('.lobby-board .cell.last-move')).toHaveCount(1);
  await expect(page.locator('.lobby-board .cell.last-move')).toHaveAttribute('aria-label', `${aiCoord} 白子，上一手`);
  const smallTargets = await page.locator('.mode-tabs button, .lobby-match button, .lobby-match select, .lobby-match input, .lobby-board .cell').evaluateAll((els) =>
    els.filter((el) => el.offsetParent !== null).map((el) => ({ tag: el.tagName, text: el.textContent.trim().slice(0, 12), ...el.getBoundingClientRect().toJSON() }))
      .filter((rect) => rect.height < 44 || rect.width < 44).map(({ tag, text, width, height }) => ({ tag, text, width, height })));
  expect(smallTargets).toEqual([]);
  // 對局中整個棋盤要在第一屏內，不必捲動才能下底排
  const boardBottom = await page.locator('.lobby-board .board').evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom));
  expect(boardBottom).toBeLessThanOrEqual(viewport.height);
  const cellSize = await page.locator('.lobby-board .cell').first().evaluate((el) => Math.round(el.getBoundingClientRect().width));
  checks.turnFeedback = { aiCoord, lastMoveMarked: true, smallTargets, cellSize, boardBottom, viewportHeight: viewport.height };
  await shot(page, '05b-ai-replied');
  const before = await apiCall(page, '/api/me', { authorization: `Bearer ${await ticketOf(page)}` });
  await page.reload();
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(board(page)).toHaveAttribute('data-match-status', 'playing');
  const afterReload = await apiCall(page, '/api/me', { authorization: `Bearer ${await ticketOf(page)}` });
  expect(afterReload.body.match).toEqual(before.body.match);
  checks.reloadKeepsMatch = { matchId: before.body.match.id, moves: before.body.match.moves?.length ?? null, same: true };

  // 3. 身分權限：另一個大廳帳號拿阿明的對局 id 下棋、認輸都被拒，阿明的對局不變
  const contextB = await browser.newContext({ viewport, isMobile, hasTouch });
  const pageB = await contextB.newPage();
  await pageB.goto(GAME_BASE);
  await expect(panel(pageB)).toHaveAttribute('data-status', 'signed-out');
  await pageB.getByTestId('lobby-login-button').click();
  await registerOnLobby(pageB, mei);
  await openLobbyMode(pageB);
  await expect(pageB.getByTestId('lobby-player-name')).toHaveValue(mei.name);
  const matchId = before.body.match.id;
  // 阿明盤面上的合法位置
  const anyMove = await page.locator('.lobby-board .cell').evaluateAll((cells) => {
    const index = cells.findIndex((cell) => cell.classList.contains('valid-move'));
    return { row: Math.floor(index / 8), col: index % 8 };
  });
  const meiMove = await apiCall(pageB, '/api/matches/current/moves', { authorization: `Bearer ${await ticketOf(pageB)}`, method: 'POST', body: { matchId, ...anyMove } });
  const meiResign = await apiCall(pageB, '/api/matches/current/resign', { authorization: `Bearer ${await ticketOf(pageB)}`, method: 'POST', body: { matchId } });
  const spoofName = await apiCall(pageB, '/api/matches', { authorization: `Bearer ${await ticketOf(pageB)}`, method: 'POST', body: { difficulty: 'easy', name: '阿明', id: 'someone-else' } });
  expect(meiMove).toMatchObject({ status: 409, body: { error: '對局已不存在或已被取代' } });
  expect(meiResign.status).toBe(409);
  expect(spoofName.body.player.name).toBe(mei.name);
  const mingAfter = await apiCall(page, '/api/me', { authorization: `Bearer ${await ticketOf(page)}` });
  expect(mingAfter.body.match).toEqual(before.body.match);
  await pageB.reload();
  await expect(board(pageB)).toHaveAttribute('data-match-status', 'playing');
  await shot(pageB, '07-other-account-own-match');
  checks.identity = {
    otherAccountMove: meiMove,
    otherAccountResign: meiResign,
    nameFromRequestIgnored: spoofName.body.player,
    ownerMatchUnchanged: true,
  };

  // 4. 完整對局：從畫面一路點到終局，戰績加一
  const timings = await playToEnd(page, 6);
  await expect(board(page)).toHaveAttribute('data-match-status', 'finished');
  const result = page.getByTestId('lobby-result');
  await expect(result).toBeVisible();
  const outcome = await result.getAttribute('data-outcome');
  const key = { win: 'wins', loss: 'losses', draw: 'draws' }[outcome];
  const finished = await apiCall(page, '/api/me', { authorization: `Bearer ${await ticketOf(page)}` });
  expect(finished.body.stats.played).toBe(1);
  expect(finished.body.stats[key]).toBe(1);
  await expect(page.getByTestId('lobby-stats')).toContainText('戰績：1 局');
  await expect(page.getByTestId('lobby-rematch')).toBeVisible();
  await expect(page.getByTestId('lobby-back')).toHaveAttribute('href', LOBBY_ORIGIN);
  await expect(page.getByTestId('lobby-turn')).toHaveCount(0);
  // 終局只留一張結果卡（含難度與再來一局），棋盤仍在第一屏
  await expect(page.getByTestId('lobby-new-game')).toHaveCount(0);
  await expect(page.getByTestId('lobby-result-card').getByTestId('lobby-difficulty')).toBeVisible();
  const finishedBoardBottom = await page.locator('.lobby-board .board').evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom));
  expect(finishedBoardBottom).toBeLessThanOrEqual(viewport.height);
  await shot(page, '08-game-finished');
  const finishedMove = await apiCall(page, '/api/matches/current/moves', { authorization: `Bearer ${await ticketOf(page)}`, method: 'POST', body: { matchId, row: 0, col: 0 } });
  expect(finishedMove).toMatchObject({ status: 409, body: { error: '這局已經結束' } });
  checks.fullGame = { finishedBoardBottom, clickedMoves: timings.length + 1, moveResponse: summary(timings), result: finished.body.match.result, stats: finished.body.stats, moveAfterEnd: finishedMove, noHorizontalScroll: await noHorizontalScroll(page) };
  expect(checks.fullGame.noHorizontalScroll).toBe(true);

  // 5. 結算卡「再來一局」沿用同難度開新局，開局後認輸，記一敗
  await page.getByTestId('lobby-rematch').click();
  await expect(board(page)).toHaveAttribute('data-match-status', 'playing');
  await expect(page.getByTestId('lobby-score')).toContainText('難度 簡單');
  await expect(page.getByTestId('lobby-result-card')).toHaveCount(0);
  await page.getByTestId('lobby-resign').click();
  await expect(page.getByTestId('lobby-result')).toHaveAttribute('data-outcome', 'loss');
  await expect(page.getByTestId('lobby-result')).toContainText('你已認輸');
  await expect(page.getByTestId('lobby-stats')).toContainText('戰績：2 局');
  await shot(page, '09-resigned');
  const resigned = await apiCall(page, '/api/me', { authorization: `Bearer ${await ticketOf(page)}` });
  checks.resign = { stats: resigned.body.stats, result: resigned.body.match.result };

  // 6. 錯票：缺票、亂碼、改簽章、改帳號、別款遊戲的票、未知金鑰都回 401
  const good = await ticketOf(page);
  const chess = await ticketOf(page, 'chess');
  const once = await ticketOf(page);
  const firstUse = await apiCall(page, '/api/me', { authorization: `Bearer ${once}` });
  const badTickets = {
    missing: await apiCall(page, '/api/me'),
    garbage: await apiCall(page, '/api/me', { authorization: 'Bearer not.a.ticket' }),
    tamperedSignature: await apiCall(page, '/api/me', { authorization: `Bearer ${tamperSignature(good)}` }),
    swappedAccount: await apiCall(page, '/api/me', { authorization: `Bearer ${tamperPayload(good, { sub: 'someone-else', name: '冒名' })}` }),
    otherGame: await apiCall(page, '/api/me', { authorization: `Bearer ${chess}` }),
    unknownKey: await apiCall(page, '/api/me', { authorization: `Bearer ${unknownKid(good)}` }),
    replayed: await apiCall(page, '/api/me', { authorization: `Bearer ${once}` }),
  };
  expect(firstUse.status).toBe(200);
  expect(decodePart(once.split('.')[1]).jti).toEqual(expect.any(String));
  expect(badTickets.replayed).toMatchObject({ status: 401, body: { error: '票證已使用過' } });
  expect(badTickets.missing).toMatchObject({ status: 401, body: { error: '缺少大廳票證' } });
  expect(badTickets.garbage).toMatchObject({ status: 401, body: { error: '票證格式錯誤' } });
  expect(badTickets.tamperedSignature).toMatchObject({ status: 401, body: { error: '票證簽章無效' } });
  expect(badTickets.swappedAccount).toMatchObject({ status: 401, body: { error: '票證簽章無效' } });
  expect(badTickets.otherGame).toMatchObject({ status: 401, body: { error: '票證不是給這款遊戲的' } });
  expect(badTickets.unknownKey).toMatchObject({ status: 401, body: { error: '找不到對應的大廳公鑰' } });
  checks.badTickets = badTickets;

  // 畫面上的錯票：攔下對服務端的請求，換成改過簽章的票證
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const headers = { ...route.request().headers() };
    if (headers.authorization) headers.authorization = `Bearer ${tamperSignature(headers.authorization.slice(7))}`;
    return route.continue({ headers });
  });
  await page.reload();
  await expect(panel(page)).toHaveAttribute('data-status', 'unavailable');
  await expect(page.getByTestId('lobby-error')).toHaveText('票證簽章無效');
  await shot(page, '10-ui-tampered-ticket');
  await page.unroute(`${API_ORIGIN}/api/**`);
  await page.getByRole('button', { name: '重新連線' }).click();
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('lobby-stats')).toContainText('戰績：2 局');
  checks.uiBadTicket = { shown: '票證簽章無效', retrySignedIn: true };

  // 7. 登出：大廳 session 清除，重新整理仍是未登入
  await page.getByTestId('lobby-logout-button').click();
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-out');
  await page.reload();
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-out');
  const afterLogout = await lobbyGet(page, '/api/session');
  const ticketAfterLogout = await lobbyGet(page, '/api/ticket?aud=reversi');
  expect(afterLogout.body.user ?? null).toBeNull();
  expect(ticketAfterLogout.status).toBe(401);
  await shot(page, '11-logged-out');
  checks.logout = { session: afterLogout.body, ticketStatus: ticketAfterLogout.status };

  // 8. 再登入：戰績仍在（存在服務端，跟著大廳帳號走）
  await page.getByTestId('lobby-login-button').click();
  await expect(page).toHaveURL(/\/login(\.html)?\?return=/);
  await page.locator('#form-login input[name=email]').fill(ming.email);
  await page.locator('#form-login input[name=password]').fill(PASSWORD);
  await page.locator('#form-login button[type=submit]').click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  await openLobbyMode(page);
  await expect(panel(page)).toHaveAttribute('data-status', 'signed-in');
  await expect(page.getByTestId('lobby-stats')).toContainText('戰績：2 局');
  await shot(page, '12-relogin-stats-kept');
  checks.relogin = { stats: await page.getByTestId('lobby-stats').textContent() };

  // 9. 地獄難度在 Worker（workerd）裡的回應時間：開局後以 API 下到終局（只在桌機量）
  if (!isMobile) {
    const hell = [];
    let state = await apiCall(page, '/api/matches', { authorization: `Bearer ${await ticketOf(page)}`, method: 'POST', body: { difficulty: 'hell' } });
    while (state.body.match.status === 'playing') {
      const [move] = getValidMoves(state.body.match.board, BLACK);
      const started = Date.now();
      state = await apiCall(page, '/api/matches/current/moves', { authorization: `Bearer ${await ticketOf(page)}`, method: 'POST', body: { matchId: state.body.match.id, ...move } });
      expect(state.status).toBe(200);
      hell.push(Date.now() - started);
    }
    checks.hellInWorker = { moveResponse: summary(hell), result: state.body.match.result };
  }

  writeFileSync(`${shotDir}/roundtrip.json`, `${JSON.stringify(evidence, null, 2)}\n`);
  await contextA.close();
  await contextB.close();
});
