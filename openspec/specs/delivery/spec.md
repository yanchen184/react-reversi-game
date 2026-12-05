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

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 乾淨安裝與建置 | 無 `node_modules` 的副本，npm 10.8.2 `npm ci`，2026-12-06 | 通過，鎖檔 hash 不變 |
| 建置 | Node 18（`npx node@18`）與 Node 24，`CI=false`、`CI=true` | 通過 |
| 網站圖示 | Chromium 讀取建置結果 | 通過 |
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發 |

- GitHub Actions 上的 `npm ci` 與部署沒有實際跑過。
