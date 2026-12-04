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
- **WHEN** 執行 `npm install` 與 `npm run build`
- **THEN** `CI=false` 與 `CI=true` 都建置成功

### Requirement: 缺口：安裝結果不固定
目前只固定 TypeScript 4.9.5，repo 沒有鎖檔，其他套件的版本 SHALL 可能隨安裝時間改變。

#### Scenario: 檢查鎖檔（設定檔檢查）
- **WHEN** 查看 repo 根目錄
- **THEN** 沒有 `package-lock.json`

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| 安裝與建置 | Node 24，2026-12-05 | 通過 |
| 建置 | Node 18.20.8，沿用 Node 24 安裝的套件，`CI=false` | 通過 |
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發 |
