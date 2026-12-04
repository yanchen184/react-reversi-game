# delivery

## Purpose

能否安裝、建置與部署。程式基準為 `d2d0975`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 部署條件
`deploy.yml` SHALL 在 push 到 main 或手動觸發時建置，成功才發佈到 `gh-pages`。

#### Scenario: 只開 PR（設定檔檢查）
- **WHEN** 開 PR 但沒有合併
- **THEN** 不觸發部署

### Requirement: 缺口：目前的程式無法建置
目前 `gameUtils.js` 以 `eval` 當變數名，建置 SHALL 失敗。

#### Scenario: 編譯原始檔（APP-G1）
- **WHEN** 編譯 `src/utils/gameUtils.js`
- **THEN** 出現 `Binding 'eval' in strict mode`

### Requirement: 缺口：安裝結果不固定
目前 repo 沒有鎖檔，全新安裝 SHALL 可能取得不相容的套件。

#### Scenario: 2026-12-05 全新安裝（指令檢查）
- **WHEN** 修正 APP-G1 後，以 `npm install` 取得的 TypeScript 7.0.2 建置
- **THEN** ESLint 報 `Environment key "jest/globals" is unknown` 而失敗；改用 4.9.5 可以建置

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| APP-G1 | `src/__tests__/rules.test.js`、`npm run build` | 缺口已重現 |
| 安裝結果 | 在副本修正 APP-G1 後建置 | 缺口已重現 |
| 部署條件 | `.github/workflows/deploy.yml` | 只讀設定，未觸發 |

- 在副本修正 APP-G1 並使用 TypeScript 4.9.5 後，`CI=true` 的建置仍因 `Game.js` 的 hooks 警告失敗；`deploy.yml` 使用 `CI: false`，可以建置。
