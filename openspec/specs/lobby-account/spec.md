# lobby-account

## Purpose

以遊戲王大廳帳號對電腦：登入狀態與票證來自大廳，盤面、勝負與戰績由服務端（`server/`）決定並依帳號保存。本機對戰不受影響。

## Requirements

### Requirement: 只在設定服務端時出現
前端 SHALL 只在建置時設定 `VITE_REVERSI_API` 才顯示「大廳帳號對戰」分頁；沒設定時畫面與原本相同，只有本機對戰。

#### Scenario: 未設定服務端（E2E）
- **WHEN** 不帶 `VITE_REVERSI_API` 建置並開啟遊戲
- **THEN** 沒有模式分頁，原有 E2E 全數通過

#### Scenario: 已設定服務端（LOBBY-UI）
- **WHEN** 帶 `VITE_REVERSI_API` 開啟遊戲並按「大廳帳號對戰」
- **THEN** 網址加上 `#lobby`，重新整理後仍停在這個模式

### Requirement: 登入與名稱
未登入時 SHALL 顯示「登入遊戲王大廳」並導到大廳登入頁；登入後玩家名稱 SHALL 是大廳暱稱且唯讀。

#### Scenario: 註冊後回到遊戲（LOBBY-UI）
- **WHEN** 未登入的玩家在大廳註冊後回到遊戲
- **THEN** 顯示大廳暱稱、唯讀，戰績為 0 局

### Requirement: 服務端驗票
服務端 SHALL 對每個請求驗證大廳 ES256 票證：簽章符合大廳 JWKS、`iss` 為大廳網址、`aud` 為 `reversi`、未過期；不符回 401 與原因。帳號與名稱 SHALL 只取自票證。

#### Scenario: 錯票（LOBBY-UI、lobbyTicket.test.js）
- **WHEN** 缺票、亂碼、改簽章、改帳號、別款遊戲的票或未知金鑰
- **THEN** 分別回 401「缺少大廳票證」「票證格式錯誤」「票證簽章無效」「票證簽章無效」「票證不是給這款遊戲的」「找不到對應的大廳公鑰」

#### Scenario: 過期票證（lobbyTicket.test.js）
- **WHEN** 票證 `exp` 早於現在
- **THEN** 回「票證已過期」

#### Scenario: 請求帶名稱（api.test.js、LOBBY-UI）
- **WHEN** 請求內容帶別的 `name` 或 `id`
- **THEN** 回應的玩家仍是票證上的帳號與暱稱

### Requirement: 帳號隔離
每個大廳帳號 SHALL 只能讀寫自己的對局與戰績；拿別人的對局 id 下棋或認輸 SHALL 回 409，原對局不變。Worker 轉給 Durable Object 的請求 SHALL 只帶驗證過的帳號，不帶用戶端標頭。

#### Scenario: 他人對局 id（LOBBY-UI、api.test.js）
- **WHEN** 帳號 B 用帳號 A 的對局 id 下棋或認輸
- **THEN** 回 409「對局已不存在或已被取代」，A 的對局與戰績不變

#### Scenario: 偽造帳號標頭（api.test.js）
- **WHEN** 用戶端自帶 `x-lobby-account`
- **THEN** Durable Object 收到的是票證上的帳號

### Requirement: 對局與戰績
服務端 SHALL 依規則判定落子、電腦應手、跳過與終局；終局、認輸或未完成就開新局 SHALL 各記一局到戰績。結束的對局再下 SHALL 回 409。

#### Scenario: 完整對局（LOBBY-UI）
- **WHEN** 玩家在畫面上對簡單電腦下到終局
- **THEN** 顯示勝負，戰績加一局，再下回 409「這局已經結束」

#### Scenario: 認輸與放棄（LOBBY-UI、api.test.js）
- **WHEN** 認輸，或對局未完成就開新局
- **THEN** 記一敗

#### Scenario: 重新整理與再登入（LOBBY-UI）
- **WHEN** 對局中重新整理，或登出後再登入
- **THEN** 對局與戰績與服務端一致

### Requirement: 登出
按「登出大廳」SHALL 清除大廳 session；之後重新整理仍是未登入，大廳不再簽發票證。

#### Scenario: 登出（LOBBY-UI）
- **WHEN** 登出後重新整理
- **THEN** 顯示未登入，`/api/ticket` 回 401

### Requirement: 跨來源限制
服務端 SHALL 只接受 `ALLOWED_ORIGINS` 列出的來源，其他來源回 403。目前服務端未部署、正式前端未設定 `VITE_REVERSI_API`，GitHub Pages 上的遊戲只有本機對戰；大廳 cookie 只在 `*.yanchen.app` 送出。

#### Scenario: 不在白名單的來源（api.test.js）
- **WHEN** 請求的 `Origin` 不在 `ALLOWED_ORIGINS`
- **THEN** 回 403

#### Scenario: 正式網站（設定檔檢查）
- **WHEN** 開啟 GitHub Pages 上的遊戲
- **THEN** 只有本機對戰

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 驗票、對局、帳號隔離、轉送 | `server/test/*.test.js`，`npm test` | 通過 |
| LOBBY-UI 登入、完整對局、身分權限、錯票、登出 | `npm run test:lobby`，截圖與 `roundtrip.json` 在 `docs/screenshots/lobby-sso/` | 本機通過，測試大廳（`tests/lobby/fakeLobby.mjs`）＋ `server/dev/localServer.mjs` |
| Worker 打包 | `npx wrangler@4 deploy --dry-run` | 通過，未部署 |
| 未設定服務端時不變 | `npm run e2e` | 25 項通過 |

- 未實測：真大廳（game.yanchen.app）、Cloudflare 上的 Worker 與 Durable Object、地獄難度在 Worker CPU 上限內的耗時、過期票證的端對端情境（只有單元測試）。
- `test:lobby` 需要 game-lobby 的 `public/`，不在 PR CI 內。
