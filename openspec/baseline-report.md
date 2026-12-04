# 黑白棋現況基線

程式基準 `d2d0975`，驗證日期 2026-12-05。產品程式碼沒有修改。

**查過的位置都沒有可用的線上版；目前的程式無法建置。在副本修正變數名後，可以玩到結算，規則與官方規則相符，但跳過回合時會卡死或亂序。**

## 來源與部署

| 項目 | 結果 |
|---|---|
| 歸屬 | `yanchen184/react-reversi-game`，尊上帳號下的私有 repo，非 fork；commit 作者為 yanchen184 |
| 線上網址 | `https://yanchen184.github.io/react-reversi-game/` 回 404，GitHub Pages 未啟用 |
| 最後部署紀錄 | 2025-04-05，`gh-pages` 的 `6efe11f`，訊息標示來自 `9943256` |
| 部署內容 | 與重建的 `9943256` 相比，中文字串相同，JS、CSS、`index.html` 不同；只能確認內容相符，不能確認是同一份產物 |
| 後端與資料庫 | 沒有 |

其他查過的位置：

- 404：`html.yanchen.app` 的 `/reversi/`、`/react-reversi-game/`、`/othello/`，以及 `react-reversi-game` 的 `vercel.app`、`netlify.app`。
- 連不上：`reversi.yanchen.app`、`othello.yanchen.app`、`react-reversi-game.pages.dev`。

無法確認：是否另有未列出的部署位置；Actions 沒有任何執行紀錄的原因。

## 規則與版本差異

原始規則採用[世界奧賽羅聯盟官方規則](https://www.worldothello.org/about/about-othello/othello-rules/official-rules/english)。規則函式沒有發現差異；走法總數第 6、7 手與[公開標準值](https://www.aartbik.com/strategy.php)相同，第 1～5 手沒有逐一核對來源。

違反官方規則的是畫面的回合切換：有合法步的一方可能少一手，另一方可能連下兩手，新局可能由白方先手。

| 版本 | 內容 | 狀態 |
|---|---|---|
| `9943256`（最後部署） | 簡單、中等、困難 | 部署檔在本機可玩到結算 |
| `d2d0975`（目前） | 加上地獄模式與思考提示 | 無法建置，沒有部署紀錄 |

兩版的 `package.json` 都是 1.0.0。以名稱與描述篩選尊上帳號下的 repo，只找到這一個黑白棋。

文件與現況不符：

- README 的線上網址是 404。
- README 寫 MIT License，但沒有 LICENSE 檔。
- `index.html` 與 `manifest.json` 引用的圖示檔不在 repo。

## 驗證結果

| 檢查 | 結果 |
|---|---|
| OpenSpec 嚴格驗證 | ✅ 4 份通過 |
| 自動測試 | ✅ 29 條通過，其中 6 條重現缺口 |
| `CI=false npm run build` | ❌ `Binding 'eval' in strict mode` |
| 瀏覽器：部署檔對中等電腦 | ✅ 玩到結算，12 比 52 |
| 瀏覽器：目前程式（副本修正變數名）對中等、地獄電腦 | ✅ 都玩到結算，26 比 38、6 比 58 |
| 瀏覽器：電腦跳過後玩家立刻落子 | ❌ 卡死（PLAY-G1） |
| 瀏覽器：375px 手機寬度 | ❌ 座標對不齊，頁面可橫向捲動 |
| `npm audit --omit=dev` | ❌ 30 個弱點（1 嚴重、17 高、3 中、9 低），含建置工具 `react-scripts` 的依賴 |

名稱含「缺口」的測試斷言目前的錯誤行為；通過代表錯誤仍在，修正後要改寫。

主要缺口，完整清單在各份 spec：

1. 無法建置（APP-G1），全新安裝也可能取得不相容的 TypeScript。
2. 電腦跳過後，玩家立刻落子會卡死（PLAY-G1）。
3. 手動跳過或重新開始後，回合可能錯亂（PLAY-G2～PLAY-G4）。

## 重跑

在 Git Bash 執行：

```bash
npm install --no-package-lock --no-save --no-audit --no-fund typescript@4.9.5
CI=true npm test
CI=false npm run build
npx -y @fission-ai/openspec@2.3.0 validate --specs --strict --no-interactive
```

## 安全操作

- 遊戲不連後端，測試與本機遊玩都不會寫入正式資料。
- `npm run deploy` 會發佈到 `gh-pages`。
- push 到 `main` 會觸發部署流程；目前會停在建置失敗，修好後就會發佈。

本次未附資料庫截圖，原因：本專案沒有資料庫。

## 跨遊戲教訓

| 原則 | 本專案證據 | 其他遊戲 |
|---|---|---|
| 有部署紀錄不等於網站可用，要打開看 | 有部署紀錄，網址 404 | 永恆山谷、情書、記憶翻牌、詐賭巫師、西洋棋 |
| 合併前要先建置 | 加入地獄模式後無法編譯 | 記憶翻牌 |
| 用已知正確的總數驗規則 | 走法總數相符，問題因此縮小到畫面流程 | 西洋棋（找出過路兵錯誤） |
| 從玩家入口測到終局，也要測跳過回合 | 一般對局能結算，跳過時才卡死 | 記憶翻牌、西洋棋（測到終局） |
| 換回合只由一處負責，換局時取消舊計時器 | 自動跳過、手動跳過與電腦落子各自切換回合 | 未比對 |
| 提交鎖檔，固定套件版本 | 全新安裝取得不相容的 TypeScript | 未比對 |

## 未驗

- GitHub Actions 上的 Node 18 安裝、建置與部署；本機使用 Node 24。
- Chromium 以外的瀏覽器與實體手機。
- 遊戲入口站是否連到本遊戲；本機沒有該專案。
- 各份 spec 列為「讀碼得出、未實測」的項目。

## 待決

1. 是否修復並重新上線；私有 repo 能否使用 GitHub Pages 需先確認。
2. 地獄模式是否納入正式版。
