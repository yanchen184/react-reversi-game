# 大廳帳號對戰

用遊戲王大廳帳號登入，對電腦的對局與戰績存在服務端，跟著帳號走。

```
reversi.yanchen.app 遊戲頁 ──SDK（.yanchen.app cookie）──▶ game.yanchen.app /api/ticket?aud=reversi ──▶ ES256 票證（含 jti）
reversi.yanchen.app 遊戲頁 ──Bearer 票證──▶ 同一個 Worker 的 /api/* ──驗票（大廳 JWKS）＋jti 只用一次──▶ 帳號專屬 Durable Object
```

## 東西放哪

| 位置 | 內容 |
|---|---|
| `src/lobby/lobbyClient.js` | 載入大廳 SDK、每次呼叫取新票證 |
| `src/components/LobbyMatch.jsx` | 大廳帳號對戰畫面 |
| `server/src/lobbyTicket.js` | 驗票（簽章、iss、aud、exp、jti、JWKS 快取） |
| `server/src/match.js` | 對局規則、電腦應手、戰績 |
| `server/src/api.js` | API 路由、CORS、jti 一次性消耗、錯誤回應 |
| `server/src/worker.js` | Worker 入口（靜態檔＋`/api/*`）與 `PlayerStore` Durable Object |
| `server/wrangler.toml` | Worker `reversi`、custom domain `reversi.yanchen.app`、assets 目錄 `build-worker/` |
| `.env.worker` | `--mode worker` 建置用的 `VITE_REVERSI_API` |
| `tests/lobby/` | 大廳原始碼（wrangler dev）＋Worker（wrangler dev）端對端實測 |
| `tests/prod/` | 正式站驗收（game.yanchen.app → reversi.yanchen.app） |

## API

| 方法與路徑 | 內容 | 回應 |
|---|---|---|
| `GET /api/me` | 玩家、戰績、目前對局 | `{player, stats, match}` |
| `POST /api/matches` | `{difficulty}`；未完成的對局記一敗 | 同上 |
| `POST /api/matches/current/moves` | `{matchId, row, col}` | 同上 |
| `POST /api/matches/current/resign` | `{matchId}` | 同上 |

錯誤：401 票證問題（含同一張票證第二次使用「票證已使用過」）、403 來源不在白名單、409 對局已結束或不是目前對局、400 輸入錯誤、413 內容超過 1024 bytes。

## 設定對照

| 設定 | 位置 | 正式值 | 本機實測值 |
|---|---|---|---|
| `VITE_LOBBY_ORIGIN` | 前端建置環境變數，預設 `https://game.yanchen.app` | 預設 | `http://localhost:18799` |
| `VITE_REVERSI_API` | `.env.worker`；空值時不顯示大廳分頁 | `https://reversi.yanchen.app` | `http://localhost:18793` |
| `LOBBY_ORIGIN` | `server/wrangler.toml` vars | `https://game.yanchen.app` | `--var` |
| `ALLOWED_ORIGINS` | `server/wrangler.toml` vars，逗號分隔 | `https://reversi.yanchen.app` | `--var`，`http://localhost:14174` |
| 大廳登記 | game-lobby `src/games.json` 的 `reversi` | `url`、`origins` 為 `https://reversi.yanchen.app` | 大廳本機 localhost 不檢查 |

## 部署

| 部分 | 網址 | 方式 |
|---|---|---|
| 大廳帳號版（前端＋API＋Durable Object） | https://reversi.yanchen.app/ | 本機 `npm run deploy:worker`（需 `wrangler login`） |
| 本機對戰版 | https://yanchen184.github.io/react-reversi-game/ | push 到 main 時 `deploy.yml` 發佈到 `gh-pages` |

`deploy:worker` 先以 `vite build --mode worker` 建置到 `build-worker/`（根路徑），再 `wrangler deploy --config server/wrangler.toml`。repo 沒有 Cloudflare secrets，Worker 不在 GitHub Actions 部署。

## 本機實測

1. `npm ci`
2. `npx playwright install chromium`
3. game-lobby 原始碼目錄先 `npm ci`
4. `LOBBY_DIR=<game-lobby 目錄> npm run test:lobby`

會以 wrangler dev 啟動大廳（18799）、黑白棋 Worker（18793）、Vite（14174），桌機與手機各一輪，截圖與 `roundtrip.json` 寫到 `docs/screenshots/lobby-sso/<desktop|mobile>/`（`SCREENSHOT_DIR` 可改）。

## 正式站驗收

需要一個已存在的正式大廳帳號（大廳沒有刪帳號 API，驗收帳號會留著）。

```bash
PROD_EMAIL=<email> PROD_PASSWORD=<密碼> SCREENSHOT_DIR=docs/screenshots/prod npm run test:prod
```

| 變數 | 說明 |
|---|---|
| `PROD_EMAIL`、`PROD_PASSWORD` | 從大廳登入畫面登入用的帳號 |
| `PROD_NAME` | 預期的大廳暱稱，預設 `黑白棋驗收` |
| `ENTRY` | `card`（預設）點大廳卡片；`direct` 直接開遊戲網址 |
| `SCREENSHOT_DIR` | 截圖與 `acceptance.json` 輸出位置，底下分 `desktop`、`mobile` |

## 已知限制

- 地獄難度在 Worker 內計算，未量測是否在 CPU 上限內。
- 票證 5 分鐘有效、只能用一次；登出後尚未使用的票證到期前仍可用。
- `test:lobby` 不在 PR CI。
