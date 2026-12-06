# 大廳帳號對戰

用遊戲王大廳帳號登入，對電腦的對局與戰績存在服務端，跟著帳號走。

```
遊戲頁 ──SDK（cookie）──▶ 大廳 /api/ticket?aud=reversi ──▶ ES256 票證
遊戲頁 ──Bearer 票證──▶ reversi-api Worker ──驗票（大廳 JWKS）──▶ 帳號專屬 Durable Object
```

## 東西放哪

| 位置 | 內容 |
|---|---|
| `src/lobby/lobbyClient.js` | 載入大廳 SDK、每次呼叫取新票證 |
| `src/components/LobbyMatch.jsx` | 大廳帳號對戰畫面 |
| `server/src/lobbyTicket.js` | 驗票（簽章、iss、aud、exp、JWKS 快取） |
| `server/src/match.js` | 對局規則、電腦應手、戰績 |
| `server/src/api.js` | API 路由、CORS、錯誤回應 |
| `server/src/worker.js` | Worker 入口與 `PlayerStore` Durable Object |
| `server/dev/localServer.mjs` | 本機服務端（同一套程式，資料在記憶體） |
| `tests/lobby/` | 測試大廳＋端對端實測 |

## API

| 方法與路徑 | 內容 | 回應 |
|---|---|---|
| `GET /api/me` | 玩家、戰績、目前對局 | `{player, stats, match}` |
| `POST /api/matches` | `{difficulty}`；未完成的對局記一敗 | 同上 |
| `POST /api/matches/current/moves` | `{matchId, row, col}` | 同上 |
| `POST /api/matches/current/resign` | `{matchId}` | 同上 |

錯誤：401 票證問題、403 來源不在白名單、409 對局已結束或不是目前對局、400 輸入錯誤、413 內容超過 1024 bytes。

## 設定對照

| 設定 | 位置 | 本機實測值 |
|---|---|---|
| `VITE_LOBBY_ORIGIN` | 前端建置環境變數，預設 `https://game.yanchen.app` | `http://localhost:8799` |
| `VITE_REVERSI_API` | 前端建置環境變數；空值時不顯示大廳分頁 | `http://localhost:8793` |
| `LOBBY_ORIGIN` | `server/wrangler.toml` vars | 命令列參數 |
| `ALLOWED_ORIGINS` | `server/wrangler.toml` vars，逗號分隔 | `http://localhost:4174` |

## 本機實測

1. `npm ci`
2. `npx playwright install chromium`
3. `npm run test:lobby`（需要 `C:/Users/user/workspace/game-lobby/public`，或以 `LOBBY_PUBLIC` 指定）

會啟動測試大廳（8799）、本機服務端（8793）、Vite（4174），截圖與 `roundtrip.json` 寫到 `docs/screenshots/lobby-sso/`。

## 部署缺口

- Worker 與 Durable Object 未部署；只跑過 `wrangler deploy --dry-run`。
- 遊戲目前在 GitHub Pages（`yanchen184.github.io`），讀不到 `game.yanchen.app` 的 cookie；要放到 `*.yanchen.app` 底下，並把該網址加進 `ALLOWED_ORIGINS`。
- 正式前端建置要設定 `VITE_REVERSI_API`。
- 大廳的遊戲清單要加入 `reversi`，`/api/ticket?aud=reversi` 才會簽發。
- 地獄難度在 Worker 內計算，未量測是否在 CPU 上限內。
- 票證是 5 分鐘的無狀態票證：登出後已簽出的票證到期前仍可用。

## 未驗

- 真大廳與 Cloudflare 環境。
- 過期票證只有單元測試。
- `test:lobby` 不在 PR CI。
