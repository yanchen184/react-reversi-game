// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { BLACK, getValidMoves } from '../../src/utils/gameUtils.js';
import { createApp, handleAccountRequest } from '../src/api.js';
import { createLobbyVerifier } from '../src/lobbyTicket.js';
import { PlayerStore, decodeAccount, encodeAccount, forwardToPlayer } from '../src/worker.js';
import { ISSUER, claims, createSigner } from './tickets.js';

const GAME_ORIGIN = 'http://localhost:4174';
const signer = await createSigner();

function memoryStorage() {
  const data = new Map();
  return { data, get: async (key) => structuredClone(data.get(key)), put: async (key, value) => void data.set(key, structuredClone(value)) };
}

/** 每個帳號一份儲存，對應 Worker 裡每個帳號一個 Durable Object。 */
function setup() {
  const stores = new Map();
  let ids = 0;
  const storeFor = (id) => stores.get(id) ?? stores.set(id, memoryStorage()).get(id);
  const app = createApp({
    verify: createLobbyVerifier({ origin: ISSUER, fetcher: async () => ({ ok: true, json: async () => ({ keys: [signer.jwk] }) }) }),
    allowedOrigins: [GAME_ORIGIN],
    dispatch: (account, request) => handleAccountRequest(account, request, storeFor(account.id), { newId: () => `match-${++ids}` }),
  });
  return { app, stores };
}

async function call(app, path, { ticket, method = 'GET', body, origin = GAME_ORIGIN, headers = {} } = {}) {
  const init = { method, headers: { ...headers } };
  if (origin) init.headers.origin = origin;
  if (ticket) init.headers.authorization = `Bearer ${typeof ticket === 'function' ? await ticket() : ticket}`;
  if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body);
  const response = await app(new Request(`http://api.test${path}`, init));
  return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
}

const ticketFor = (sub, name, extra = {}) => signer.sign(claims({ sub, name, ...extra }));

describe('API 身分', () => {
  it('缺票、錯票回 401 與原因', async () => {
    const { app } = setup();
    expect(await call(app, '/api/me')).toMatchObject({ status: 401, body: { error: '缺少大廳票證' } });
    expect(await call(app, '/api/me', { ticket: 'garbage' })).toMatchObject({ status: 401, body: { error: '票證格式錯誤' } });
    expect(await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明', { aud: 'chess' }) })).toMatchObject({ status: 401, body: { error: '票證不是給這款遊戲的' } });
  });

  it('名稱只取票證，請求帶的名稱與帳號不採用', async () => {
    const { app, stores } = setup();
    const ticket = () => ticketFor('user-a', '阿明');
    const me = await call(app, '/api/me', { ticket });
    expect(me).toMatchObject({ status: 200, body: { player: { id: 'user-a', name: '阿明' }, stats: { played: 0 }, match: null } });

    const started = await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'easy', name: '冒名', id: 'user-b', account: { id: 'user-b' } } });
    expect(started.body.player).toEqual({ id: 'user-a', name: '阿明' });
    expect([...stores.keys()]).toEqual(['user-a']);
  });

  it('B 拿 A 的對局 id 下棋或認輸都被拒，A 的對局不變', async () => {
    const { app } = setup();
    const a = () => ticketFor('user-a', '阿明');
    const b = () => ticketFor('user-b', '小美');
    const { body: aMatch } = await call(app, '/api/matches', { ticket: a, method: 'POST', body: { difficulty: 'easy' } });
    const [move] = getValidMoves(aMatch.match.board, BLACK);

    const moveAsB = await call(app, '/api/matches/current/moves', { ticket: b, method: 'POST', body: { matchId: aMatch.match.id, ...move } });
    expect(moveAsB).toMatchObject({ status: 409, body: { error: '對局已不存在或已被取代' } });
    const resignAsB = await call(app, '/api/matches/current/resign', { ticket: b, method: 'POST', body: { matchId: aMatch.match.id } });
    expect(resignAsB.status).toBe(409);

    const after = await call(app, '/api/me', { ticket: a });
    expect(after.body.match).toEqual(aMatch.match);
    expect(after.body.stats.played).toBe(0);
  });
});

describe('票證一次性使用', () => {
  it('同一張票證第二次使用回 401「票證已使用過」', async () => {
    const { app } = setup();
    const ticket = await ticketFor('user-a', '阿明');
    expect((await call(app, '/api/me', { ticket })).status).toBe(200);
    expect(await call(app, '/api/me', { ticket })).toMatchObject({ status: 401, body: { error: '票證已使用過' } });
    expect((await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明') })).status).toBe(200);
  });

  it('驗票失敗的請求不消耗票證；別的帳號的同 jti 互不影響', async () => {
    const { app } = setup();
    const jti = 'shared-jti';
    expect((await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明', { jti }), origin: 'https://evil.test' })).status).toBe(403);
    expect((await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明', { jti }) })).status).toBe(200);
    expect((await call(app, '/api/me', { ticket: await ticketFor('user-b', '小美', { jti }) })).status).toBe(200);
  });

  it('已過期的 jti 紀錄會被清掉，不會無限增加', async () => {
    const storage = memoryStorage();
    const request = () => new Request('http://api.test/api/me');
    const base = { id: 'user-a', name: '阿明' };
    let clock = 1_000_000_000;
    const now = () => clock * 1000;
    await handleAccountRequest({ ...base, jti: 'old', exp: clock + 300 }, request(), storage, { now });
    clock += 400;
    await handleAccountRequest({ ...base, jti: 'new', exp: clock + 300 }, request(), storage, { now });
    expect(Object.keys(storage.data.get('usedTickets'))).toEqual(['new']);
  });
});

describe('API 對局', () => {
  it('開局、下到終局、戰績加一；結束後再下回 409', async () => {
    const { app } = setup();
    const ticket = () => ticketFor('user-a', '阿明');
    let { body } = await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'easy' } });
    const matchId = body.match.id;
    while (body.match.status === 'playing') {
      const [move] = getValidMoves(body.match.board, BLACK);
      const response = await call(app, '/api/matches/current/moves', { ticket, method: 'POST', body: { matchId, ...move } });
      expect(response.status).toBe(200);
      body = response.body;
    }
    expect(body.stats.played).toBe(1);
    expect(body.stats[{ win: 'wins', loss: 'losses', draw: 'draws' }[body.match.result.outcome]]).toBe(1);
    const again = await call(app, '/api/matches/current/moves', { ticket, method: 'POST', body: { matchId, row: 0, col: 0 } });
    expect(again).toMatchObject({ status: 409, body: { error: '這局已經結束' } });
    expect((await call(app, '/api/me', { ticket })).body.stats.played).toBe(1);
  });

  it('未完成就開新局算一敗；舊對局 id 失效', async () => {
    const { app } = setup();
    const ticket = () => ticketFor('user-a', '阿明');
    const first = await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'easy' } });
    const second = await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'medium' } });
    expect(second.body.stats).toEqual({ played: 1, wins: 0, losses: 1, draws: 0 });
    expect(second.body.match).toMatchObject({ difficulty: 'medium', status: 'playing' });
    const stale = await call(app, '/api/matches/current/resign', { ticket, method: 'POST', body: { matchId: first.body.match.id } });
    expect(stale.status).toBe(409);
  });

  it('認輸記一敗', async () => {
    const { app } = setup();
    const ticket = () => ticketFor('user-a', '阿明');
    const { body } = await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'easy' } });
    const resigned = await call(app, '/api/matches/current/resign', { ticket, method: 'POST', body: { matchId: body.match.id } });
    expect(resigned.body).toMatchObject({ stats: { played: 1, losses: 1 }, match: { status: 'finished', result: { resigned: true, outcome: 'loss' } } });
  });

  it('錯誤輸入：難度、JSON、過大內容、未知路徑', async () => {
    const { app } = setup();
    const ticket = () => ticketFor('user-a', '阿明');
    expect(await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'god' } })).toMatchObject({ status: 400, body: { error: '沒有這個難度' } });
    expect(await call(app, '/api/matches', { ticket, method: 'POST', body: '{bad' })).toMatchObject({ status: 400, body: { error: '請求內容不是有效的 JSON' } });
    expect(await call(app, '/api/matches', { ticket, method: 'POST', body: { difficulty: 'easy', pad: 'x'.repeat(2000) } })).toMatchObject({ status: 413 });
    expect(await call(app, '/api/nope', { ticket })).toMatchObject({ status: 404 });
  });
});

describe('CORS', () => {
  it('允許的來源有 CORS 標頭；預檢回 204', async () => {
    const { app } = setup();
    const preflight = await call(app, '/api/me', { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(GAME_ORIGIN);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('authorization');
    const denied = await call(app, '/api/me', {});
    expect(denied.headers.get('access-control-allow-origin')).toBe(GAME_ORIGIN);
  });

  it('不在白名單的來源回 403', async () => {
    const { app } = setup();
    const response = await call(app, '/api/me', { ticket: await ticketFor('user-a', '阿明'), origin: 'https://evil.test' });
    expect(response).toMatchObject({ status: 403, body: { error: '來源網站不在允許清單' } });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('Worker 轉送', () => {
  it('只轉送驗證過的帳號，用戶端自帶的帳號標頭不會傳到 Durable Object', async () => {
    const fetch = vi.fn(async () => new Response('{}'));
    const env = { PLAYERS: { idFromName: vi.fn((name) => `id:${name}`), get: vi.fn(() => ({ fetch })) } };
    const request = new Request('http://api.test/api/matches', {
      method: 'POST',
      headers: { 'x-lobby-account': encodeAccount({ id: 'user-b', name: '冒名' }), authorization: 'Bearer secret', cookie: 'a=b' },
      body: JSON.stringify({ difficulty: 'easy' }),
    });
    await forwardToPlayer(env, { id: 'user-a', name: '阿明', jti: 'ticket-1', exp: 123 }, request);

    expect(env.PLAYERS.idFromName).toHaveBeenCalledWith('user-a');
    const forwarded = fetch.mock.calls[0][0];
    expect(decodeAccount(forwarded.headers.get('x-lobby-account'))).toEqual({ id: 'user-a', name: '阿明', jti: 'ticket-1', exp: 123 });
    expect(forwarded.headers.get('authorization')).toBeNull();
    expect(forwarded.headers.get('cookie')).toBeNull();
    expect(await forwarded.json()).toEqual({ difficulty: 'easy' });
  });

  it('Durable Object 以轉送的帳號（含中文暱稱）存取自己的資料', async () => {
    const storage = memoryStorage();
    const store = new PlayerStore({ storage });
    const request = new Request('http://api.test/api/me', { headers: { 'x-lobby-account': encodeAccount({ id: 'user-a', name: '阿明', jti: 'ticket-1', exp: 4_000_000_000 }) } });
    const response = await store.fetch(request);
    expect(await response.json()).toMatchObject({ player: { id: 'user-a', name: '阿明' }, stats: { played: 0 } });
    expect(storage.data.get('record').account).toEqual({ id: 'user-a', name: '阿明' });
  });
});
