# delivery

## Purpose

能否安裝、建置與部署。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 部署條件
`deploy.yml` SHALL 在 push 到 main 或手動觸發時建置，成功才發佈到 `gh-pages`；權限只有 `contents: write`，同時只跑一個部署。

#### Scenario: 只開 PR（設定檔檢查）
- **WHEN** 開 PR 但沒有合併
- **THEN** 不觸發部署

### Requirement: 建置
全新安裝後 SHALL 以 Vite 建置，產物輸出到 `build/`，資源路徑以 `/react-reversi-game/` 開頭，與 `deploy.yml` 發佈的資料夾及 GitHub Pages 路徑一致。

#### Scenario: 全新安裝後建置（指令檢查）
- **WHEN** 執行 `npm ci` 與 `npm run build`
- **THEN** 建置成功，`build/index.html` 引用的 `favicon.ico`、`manifest.json` 與 JS、CSS 都在 `/react-reversi-game/` 底下

### Requirement: 大廳帳號版部署
`npm run deploy:worker` SHALL 以 `vite build --mode worker` 建置到 `build-worker/`（資源路徑以 `/` 開頭、`VITE_REVERSI_API` 取自 `.env.worker`），再以 `server/wrangler.toml` 部署 Worker `reversi`：custom domain `reversi.yanchen.app`、不開 workers.dev、靜態檔由 assets 回應、只有 `/api/*` 與 `/media/*` 進 Worker 程式（`server/wrangler.toml` 的 `run_worker_first`）。repo 沒有 Cloudflare secrets，這一步在本機以 `wrangler login` 的帳號執行，不在 GitHub Actions。

#### Scenario: Worker 建置（指令檢查）
- **WHEN** 執行 `npm run build:worker` 與 `npx wrangler deploy --config server/wrangler.toml --dry-run`
- **THEN** `build-worker/index.html` 引用 `/assets/`，打包綁定 `PLAYERS`、`ASSETS`、`LOBBY_ORIGIN`、`ALLOWED_ORIGINS`

#### Scenario: 影片分段讀取（自動化測試 + 線上讀回）
- **WHEN** 對 `/media/` 下的檔案送 `Range: bytes=0-99`
- **THEN** `server/src/media.js` 的 `rangeAsset` 回 206、`Content-Range: bytes 0-99/<檔案大小>`、`Accept-Ranges: bytes`，內容 100 bytes；超出檔案大小回 416；多段範圍或格式不符回 200 整檔；不帶 Range 回 200 整檔並附 `Accept-Ranges: bytes`（`server/test/media.test.js`）。2026-12-08 部署後讀回 `reversi-promo.mp4`（2,106,624 B）與 `reversi-acceptance.mp4`（2,803,091 B）皆符合

### Requirement: 鎖檔可重現安裝
repo SHALL 提交 `package-lock.json`，每個套件都有 `resolved` 與 `integrity`；本機與 `deploy.yml` 都以 `npm ci` 照鎖檔安裝。

#### Scenario: 乾淨安裝不改鎖檔（指令檢查）
- **WHEN** 在沒有 `node_modules` 的目錄執行 `npm ci`
- **THEN** 安裝成功，`package-lock.json` 內容不變

### Requirement: 網站圖示
`index.html` 與 `manifest.json` 引用的 `favicon.ico`、`logo192.png`、`logo512.png` SHALL 都在 `public/`，部署後可讀取。

#### Scenario: 瀏覽器讀取圖示（手動驗證）
- **WHEN** 開啟建置後的遊戲
- **THEN** 三個圖示都回 200 並能解碼，console 沒有 404

### Requirement: PR CI
`.github/workflows/ci.yml` SHALL 在每個 pull request 以 Node 24 依序執行 `npm ci`、確認鎖檔未變、`npm audit --audit-level=high`、`npm run lint`、`npm test`、`npm run build`、安裝 Playwright Chromium、Firefox、WebKit、`npm run e2e`（Chromium、Firefox、WebKit 桌機 1440×900，Chromium 手機 375×667，WebKit 手機 320×568，各跑完整對局，每個盤面都對照規則函式），任一步失敗即失敗；不部署，權限只有 `contents: read`。

#### Scenario: 開 PR（CI 檢查）
- **WHEN** 開 PR 或推新 commit 到 PR 分支
- **THEN** CI 跑完上述步驟並回報結果，不發佈到 `gh-pages`

### Requirement: 依賴弱點
`npm audit` SHALL 沒有嚴重與高風險弱點；PR CI 以 `npm audit --audit-level=high` 檢查。

#### Scenario: 執行 audit（指令檢查）
- **WHEN** 執行 `npm audit`
- **THEN** 回報 0 個弱點

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 乾淨安裝與建置 | 無 `node_modules` 的副本，Node 24 `npm ci`，2026-12-06 | 通過，鎖檔 hash 不變 |
| PR CI | 本機照 `ci.yml` 步驟跑 Node 24；GitHub Actions 結果見 PR #1 checks | 本機通過 |
| 依賴弱點 | `npm audit`，2026-12-06 | 換掉 CRA 後 56 → 0 |
| 建置 | Node 24，`vite build` | 通過 |
| 網站圖示 | Playwright E2E-1 讀取建置結果 | 通過 |
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發；repo 為私有、GitHub Pages 未啟用（API 回 404） |

- GitHub Actions 上的部署沒有實際跑過。
