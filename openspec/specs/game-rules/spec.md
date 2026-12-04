# game-rules

## Purpose

棋盤規則：開局、合法步、翻子、結束與勝負。回合切換見 match-play。程式基準為 `d2d0975`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 開局
棋盤 SHALL 為 8×8，D4、E5 為白子，E4、D5 為黑子，黑方先手。

#### Scenario: 黑方第一手（RULE-1）
- **WHEN** 開新局
- **THEN** 黑方可下 C4、D3、E6、F5

### Requirement: 合法步與翻子
落子 SHALL 至少夾住一顆對方棋子，並翻轉八個方向所有被夾住的棋子。

#### Scenario: 走法總數（RULE-2）
- **WHEN** 從開局展開 1 到 7 手
- **THEN** 走法總數為 4、12、56、244、1396、8200、55092

#### Scenario: 八個方向（RULE-3）
- **WHEN** 一手同時在八個方向夾住白子
- **THEN** 被夾住的白子全部翻成黑子；中間有空格的方向不算夾住

#### Scenario: 不合法的位置（RULE-4）
- **WHEN** 下在夾不到棋子或已有棋子的位置
- **THEN** 棋盤不變

### Requirement: 結束與勝負
棋局 SHALL 在雙方都無子可下時結束，棋子多者勝，同數為平手。

#### Scenario: 只有一方無子可下（RULE-5）
- **WHEN** 白方無子可下、黑方仍可下
- **THEN** 棋局繼續

#### Scenario: 雙方無子可下（RULE-6）
- **WHEN** 棋盤未滿，但雙方都無子可下
- **THEN** 棋局結束，依棋子數判定黑勝、白勝或平手

## Evidence and limits

| 條件 | 測試 | 狀態 |
|---|---|---|
| RULE-1～RULE-6 | `src/__tests__/rules.test.js` | 通過 |

- 原始 `gameUtils.js` 無法編譯（見 delivery 的 APP-G1）；測試只在記憶體內把變數 `eval` 改名後執行。
