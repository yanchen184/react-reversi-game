# ai-opponent

## Purpose

電腦（白方）如何選擇落子。程式基準為 `d2d0975`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 合法落子
四種難度的電腦 SHALL 只下合法步，且不改動傳入的棋盤。

#### Scenario: 有子可下（AI-1）
- **WHEN** 黑方下 D3 後，由 easy、medium、hard 或 hell 選步
- **THEN** 回傳一個合法步，棋盤不變

#### Scenario: 無子可下（AI-2）
- **WHEN** 電腦無子可下
- **THEN** 回傳 null

### Requirement: 角落優先
medium 與 hard SHALL 在能下角落時選角落。

#### Scenario: 角落與其他位置都能下（AI-3）
- **WHEN** A1 與其他位置都是合法步
- **THEN** 選 A1

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| AI-1～AI-3 | `src/__tests__/ai.test.js` | 通過 |
| hell 的回應時間 | Chromium 手動驗證一局，29 手 | 玩到結算；每手 1.0～3.1 秒，含固定 1 秒延遲 |

- 讀碼得出、未實測：hell 依棋子數搜尋 4～6 層；easy 的選法與各難度的強弱未驗證。
