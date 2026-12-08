# ai-opponent

## Purpose

電腦如何選擇落子，以及四種難度的強弱與公平性。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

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
medium 與 hard SHALL 在角落是好步時選角落；hard 與 hell SHALL 不選下了就必輸的角。

#### Scenario: 角落與其他位置都能下（AI-3）
- **WHEN** A1 與其他位置都是合法步，且 A1 不會讓自己輸
- **THEN** medium 與 hard 選 A1

#### Scenario: 下角必輸（AI-5）
- **WHEN** 白下 A1 後黑回 B4 即雙方無步、黑 7 比白 3 獲勝
- **THEN** hard 與 hell 改下 G4

### Requirement: 終局正確計分
hell 的搜尋 SHALL 在棋局結束的節點用實際勝負計分，勝局優於任何未結束的局面。

#### Scenario: 殘局最佳結果（AI-4）
- **WHEN** 隨機對局剩 4 格以內、輪到 hell
- **THEN** hell 的選步達到窮舉求得的最佳勝負

### Requirement: 可重現的隨機性
每種難度 SHALL 接受亂數函式；同分的候選步依亂數挑選。給相同種子時結果相同。

#### Scenario: 同種子同結果（INV-4）
- **WHEN** easy、medium、hard 以相同種子各下一局，hell 以相同種子選同一盤面
- **THEN** 兩次結果完全相同

### Requirement: 難度分級與公平
各難度 SHALL 滿足以下自對打指標（種子固定，`src/__tests__/balance.test.js` 跑 200 局）。

#### Scenario: 強弱（BAL-1）
- **WHEN** medium 對 easy、hard 對 medium，各 200 局，兩邊輪流執黑
- **THEN** 強方得分分別高於 0.65 與 0.85

#### Scenario: 先後手（BAL-2）
- **WHEN** easy、medium、hard 各自互打 200 局
- **THEN** 黑方得分介於 0.4 與 0.6

#### Scenario: 不重複與局長（BAL-3）
- **WHEN** easy、medium、hard 各自互打 200 局
- **THEN** 不同棋譜比例高於 0.9、前 4 手熵高於 4 bits、局長中位數至少 58 手

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| AI-1～AI-5 | `src/__tests__/ai.test.js`、`src/__tests__/invariants.test.js` | 通過 |
| BAL-1～BAL-3 | `src/__tests__/balance.test.js` | 通過 |
| hell 強度 | `npm run selfplay`（hell 對 hard 40 局） | 得分 0.81；對 easy 40 局全勝 |
| hell 每手計算時間 | 本機 Node 24，10 局 236 手 | 中位數 44ms，最長 437ms |

- hell 依棋子數搜尋 4～6 層，評估函式為啟發式；搜尋到底時才用實際勝負。
- hard 為兩層搜尋（自己一步、對手最佳回應），評估用位置權重表，角有子後相鄰格改為正分。
