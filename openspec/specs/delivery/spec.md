# delivery

## Purpose

能否安裝、建置與部署。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 部署條件
`deploy.yml` SHALL 在 push 到 main 或手動觸發時建置，成功才發佈到 `gh-pages`。

#### Scenario: 只開 PR（設定檔檢查）
- **WHEN** 開 PR 但沒有合併
- **THEN** 不觸發部署

### Requirement: 建置
全新安裝後 SHALL 可以建置。

#### Scenario: 全新安裝後建置（指令檢查）
- **WHEN** 執行 `npm ci` 與 `npm run build`
- **THEN** `CI=false` 與 `CI=true` 都建置成功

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
`.github/workflows/ci.yml` SHALL 在每個 pull request 以 Node 18 依序執行 `npm ci`、確認鎖檔未變、`eslint --max-warnings=0 src`、`npm test`、`npm run build`，任一步失敗即失敗；不部署，權限只有 `contents: read`。

#### Scenario: 開 PR（CI 檢查）
- **WHEN** 開 PR 或推新 commit 到 PR 分支
- **THEN** CI 跑完上述步驟並回報結果，不發佈到 `gh-pages`

### Requirement: 缺口：建置工具的依賴弱點
`npm audit` SHALL 沒有嚴重與高風險弱點。目前有 56 個（1 嚴重、13 高），全部來自 `react-scripts` 5.0.1 帶入的建置與開發伺服器工具，要換掉 CRA 才能修。

#### Scenario: 執行 audit（指令檢查）
- **WHEN** 執行 `npm audit`
- **THEN** 目前回報 56 個弱點；`npm audit fix` 不加 `--force` 不改任何套件

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 乾淨安裝與建置 | 無 `node_modules` 的副本，npm 10.8.2 與 11.6.2 `npm ci`，2026-12-06 | 通過，鎖檔 hash 不變 |
| PR CI | 本機照 `ci.yml` 步驟跑 Node 18；GitHub Actions 結果見 PR #1 checks | 本機通過 |
| 依賴弱點 | `npm audit`，2026-12-06 | 61 → 56，剩下的需破壞性升版 |
| 建置 | Node 18（`npx node@18`）與 Node 24，`CI=false`、`CI=true` | 通過 |
| 網站圖示 | Chromium 讀取建置結果 | 通過 |
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發 |

- GitHub Actions 上的部署沒有實際跑過。
