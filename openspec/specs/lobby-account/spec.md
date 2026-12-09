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
- **WHEN** 帶 `VITE_REVERSI_API` 開啟網站根目錄（大廳卡片的連結）
- **THEN** 預設為「大廳帳號對戰」

#### Scenario: 切到本機對戰（LOBBY-UI）
- **WHEN** 帶 `VITE_REVERSI_API` 的版本按「本機對戰」
- **THEN** 網址加上 `#local`，重新整理後仍停在本機對戰

### Requirement: 登入與名稱
未登入時 SHALL 顯示「登入遊戲王大廳」並導到大廳登入頁；登入後玩家名稱 SHALL 是大廳暱稱且唯讀。

#### Scenario: 註冊後回到遊戲（LOBBY-UI）
- **WHEN** 未登入的玩家在大廳註冊後回到遊戲
- **THEN** 顯示大廳暱稱、唯讀，戰績為 0 局

### Requirement: 服務端驗票
服務端 SHALL 對每個請求驗證大廳 ES256 票證：簽章符合大廳 JWKS、`iss` 為大廳網址、`aud` 為 `reversi`、未過期、帶 `jti`；不符回 401 與原因。每張票證 SHALL 只能用一次：同一帳號的同一 `jti` 第二次使用回 401「票證已使用過」，紀錄保留到票證到期。帳號與名稱 SHALL 只取自票證。

#### Scenario: 錯票（LOBBY-UI、lobbyTicket.test.js）
- **WHEN** 缺票、亂碼、改簽章、改帳號、別款遊戲的票或未知金鑰
- **THEN** 分別回 401「缺少大廳票證」「票證格式錯誤」「票證簽章無效」「票證簽章無效」「票證不是給這款遊戲的」「找不到對應的大廳公鑰」

#### Scenario: 過期票證（lobbyTicket.test.js）
- **WHEN** 票證 `exp` 早於現在
- **THEN** 回「票證已過期」

#### Scenario: 重複使用票證（api.test.js）
- **WHEN** 同一張票證送第二次
- **THEN** 回 401「票證已使用過」；驗票失敗或來源被擋的請求不消耗票證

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

### Requirement: 對局畫面回饋
大廳對局畫面 SHALL 讓玩家隨時知道輪到誰、電腦下在哪、局是否結束：上一手棋格標紅點，棋格用 aria-label 寫出座標與狀態；送出落子後到伺服器回應前，狀態列顯示「電腦思考中…」且停用落子與認輸；終局或認輸後只顯示一張結果卡（取代開新局卡），內含電腦難度選單、「再來一局（所選難度）」與「回大廳」。進入或重新整理時只接續進行中的對局；上一局已結束時 SHALL 顯示開局前畫面（「尚未開局」、初始棋盤與「選好電腦難度，按「開新局」開始」提示，寬度 ≥ 900px 才顯示預覽棋盤），不再顯示上一局的結果卡，結果只記在戰績。按鈕、下拉與棋格的可點區 SHALL 至少 44px；寬度 ≥ 900px 時棋盤在左欄、控制在右欄，手機對局中與終局時棋盤 SHALL 完整落在第一屏。

#### Scenario: 思考中（LOBBY-UI `thinkingState`）
- **WHEN** 玩家落子且伺服器回應延遲 800 ms
- **THEN** 狀態列為「電腦思考中…」，認輸鈕停用，可落子格為 0

#### Scenario: 上一手與電腦落點（LOBBY-UI）
- **WHEN** 電腦回應一手
- **THEN** 該格有紅點、aria-label 含「上一手」，狀態列寫出電腦落點座標

#### Scenario: 結果卡（LOBBY-UI）
- **WHEN** 對局終局或認輸
- **THEN** 只顯示一張結果卡：勝負、電腦難度選單、依所選難度開局的「再來一局（難度）」，以及連到大廳的「回大廳」；不另顯示開新局卡，手機 390×844 棋盤仍完整落在第一屏

#### Scenario: 進入時上一局已結束（LobbyMatch.test.jsx）
- **WHEN** `/api/me` 回傳的對局 status 為 finished
- **THEN** 顯示「尚未開局」預覽，沒有結果卡與認輸鈕，主要按鈕為「開新局」；status 為 playing 時照常接續該局

#### Scenario: 可點區與版面（LOBBY-UI，桌機 1280、手機 390）
- **WHEN** 掃描模式分頁、大廳按鈕、下拉、輸入框與棋格
- **THEN** 寬或高小於 44px 的清單為空，無橫向捲動，手機對局中棋盤底緣在視窗內

### Requirement: 登出
按「登出大廳」SHALL 清除大廳 session；之後重新整理仍是未登入，大廳不再簽發票證。

#### Scenario: 登出（LOBBY-UI）
- **WHEN** 登出後重新整理
- **THEN** 顯示未登入，`/api/ticket` 回 401

### Requirement: 跨來源限制
服務端 SHALL 只接受 `ALLOWED_ORIGINS` 列出的來源，其他來源回 403。大廳帳號版部署在 `https://reversi.yanchen.app`（Worker `reversi` 同時提供靜態檔與 `/api/*`，`ALLOWED_ORIGINS` 為該網址）；GitHub Pages 版建置時不帶 `VITE_REVERSI_API`，只有本機對戰，因為大廳 cookie 只在 `*.yanchen.app` 送出。

#### Scenario: 不在白名單的來源（api.test.js）
- **WHEN** 請求的 `Origin` 不在 `ALLOWED_ORIGINS`
- **THEN** 回 403

#### Scenario: GitHub Pages（設定檔檢查）
- **WHEN** 開啟 GitHub Pages 上的遊戲
- **THEN** 只有本機對戰

#### Scenario: 正式網站（PROD-UI）
- **WHEN** 從 https://game.yanchen.app 登入後點黑白棋卡片，開啟 https://reversi.yanchen.app/
- **THEN** 直接是「大廳帳號對戰」並顯示大廳暱稱（唯讀），可下完一局並記入戰績；遊戲內登出後大廳 `/api/session` 的 user 為 null，大廳首頁回到未登入

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 驗票、對局、帳號隔離、轉送 | `server/test/*.test.js`，`npm test` | 通過 |
| LOBBY-UI 登入、完整對局、身分權限、錯票、重複票證、登出 | `npm run test:lobby`（桌機 1280、手機 390），截圖與 `roundtrip.json` 在 `docs/screenshots/lobby-sso/<desktop\|mobile>/` | 2026-12-08 本機通過：game-lobby `636eb21` 原始碼與本 Worker 都以 wrangler dev 執行 |
| 地獄難度耗時 | `roundtrip.json` 的 `hellInWorker`（wrangler dev 本機 workerd） | 29 步，中位數 50 ms、最長 162 ms（含網路與驗票）；Cloudflare 上的 CPU 時間未量測 |
| Worker 打包 | `npx wrangler deploy --config server/wrangler.toml --dry-run` | 通過 |
| 未設定服務端時不變 | `npm run e2e` | 25 項通過 |
| PROD-UI 正式網站 | `npm run test:prod`（`tests/prod/`，桌機 1440、手機 390，`ENTRY=card`），截圖與 `acceptance.json`（不含 email，登入截圖遮住 email 欄）在 `docs/screenshots/acceptance/prod/<desktop\|mobile>/` | 2026-12-08 正式站通過：Worker `reversi` 版本 `d4b4d6e6`（v1.1.0）；桌機 30 手、手機 31 手，每步回應中位數 186 ms、199 ms；地獄 29 手中位數 216 ms、最長 697 ms；重新整理後戰績仍在；2026-12-09 Worker 版本 `5f5e5e37` 起，重新整理後不再顯示上一局結果卡，改顯示開局前預覽 |

- 過期票證只有單元測試。
- `test:lobby` 需要 game-lobby 原始碼（`LOBBY_DIR`），不在 PR CI 內。
