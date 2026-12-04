# match-play

## Purpose

玩家在畫面上的對局流程。程式基準為 `d2d0975`。本檔描述目前行為；名稱以「缺口」開頭的需求是已知錯誤，不是目標，修正時應改寫。

## Requirements

### Requirement: 對電腦
預設模式 SHALL 為玩家執黑對中等電腦；電腦思考時玩家不能落子。

#### Scenario: 電腦回手（PLAY-1）
- **WHEN** 玩家下 D3
- **THEN** 0.5 秒後電腦落子，再輪到玩家

#### Scenario: 不能下的時機與位置（PLAY-2）
- **WHEN** 玩家點不合法的位置，或在電腦思考時點棋盤
- **THEN** 棋盤不變

#### Scenario: 玩到結算（PLAY-5）
- **WHEN** 玩家對 easy、medium 或 hard 下到最後
- **THEN** 顯示「遊戲結束」，勝方與棋子數相符

### Requirement: 雙人模式
雙人模式 SHALL 由黑白雙方在同一畫面輪流落子，並可重新開始。

#### Scenario: 輪流與重新開始（PLAY-3）
- **WHEN** 雙方各下一手，再按「重新開始」
- **THEN** 先輪回黑方，再回到開局的兩黑兩白

### Requirement: 自動跳過
一方無子可下時，畫面 SHALL 顯示提示，1 秒後輪到對方。

#### Scenario: 白方無子可下（PLAY-4）
- **WHEN** 黑方落子後白方無子可下，且沒有人操作
- **THEN** 1 秒後輪到黑方

### Requirement: 缺口：電腦跳過後可能卡死
目前電腦無子可下時有兩個計時器都會切換回合，棋局 SHALL 可能卡住。

#### Scenario: 玩家立刻落子（PLAY-G1）
- **WHEN** 中等電腦無子可下，玩家在輪回自己後約 0.5 秒內落子
- **THEN** 畫面顯示輪到玩家，但點合法步沒有反應，直到重新開始

### Requirement: 缺口：手動跳過後回合錯亂
目前手動跳過不會取消自動跳過，回合 SHALL 可能再被切換一次。

#### Scenario: 白方少一手（PLAY-G2）
- **WHEN** 雙人模式白方手動跳過，黑方在 1 秒內落子，白方已有合法步
- **THEN** 回合仍跳回黑方

#### Scenario: 電腦連下兩手（PLAY-G3）
- **WHEN** 玩家無子可下並手動跳過，電腦落子後玩家已有合法步
- **THEN** 玩家來不及落子時，電腦再下一手

### Requirement: 缺口：新局可能由白方先手
目前重新開始不會取消自動跳過，新局 SHALL 可能變成白方先手。

#### Scenario: 等待跳過時重新開始（PLAY-G4）
- **WHEN** 雙人模式黑方無子可下，在 1 秒內按「重新開始」
- **THEN** 新局的黑方還沒落子，就輪到白方

### Requirement: 缺口：雙人模式顯示地獄警告
目前從地獄難度切到雙人模式後，畫面 SHALL 仍顯示地獄模式警告。

#### Scenario: 切換模式（PLAY-G5）
- **WHEN** 選地獄難度，再選雙人模式
- **THEN** 地獄模式警告仍在

### Requirement: 缺口：手機版面偏移
目前在 375px 寬的畫面，棋盤座標 SHALL 與格子對不齊，頁面可橫向捲動。

#### Scenario: 375px 寬（手動驗證）
- **WHEN** 以 375px 寬開啟遊戲
- **THEN** 座標偏離對應的格子，頁面寬 383px

## Evidence and limits

| 條件 | 證據 | 狀態 |
|---|---|---|
| PLAY-1～PLAY-5 | `src/__tests__/Game.test.js` | 通過 |
| PLAY-G1～PLAY-G5 | `src/__tests__/Game.test.js` | 缺口已重現 |
| PLAY-G1 | Chromium 手動驗證，指定起始盤面 | 缺口已重現 |
| 手機版面 | Chromium 手動驗證，375×800 | 缺口已重現 |

- hell 的兩個計時器同為 1 秒，讀碼判斷可能不需操作就卡死；在 Chromium 試 10 次都沒有發生。
- 讀碼得出、未實測：棋子翻回原色時可能不播放翻轉動畫。
