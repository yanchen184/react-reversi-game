# 黑白棋現況基線

在 `d2d0975` 上修復建置、回合切換、手機版面與雙人模式的地獄提示，並補上鎖檔與網站圖示，驗證日期 2026-12-06。

**可以建置並玩到結算，跳過回合不再卡死或亂序。尚未部署，查過的位置都沒有可用的線上版。**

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

`d2d0975` 違反官方規則的是畫面的回合切換：有合法步的一方可能少一手，另一方可能連下兩手，新局可能由白方先手。本次已修正（PLAY-6～PLAY-9）。

| 版本 | 內容 | 狀態 |
|---|---|---|
| `9943256`（最後部署） | 簡單、中等、困難 | 部署檔在本機可玩到結算 |
| `d2d0975`（目前的 `main`） | 加上地獄模式與思考提示 | 無法建置，沒有部署紀錄 |
| 本次修復 | 功能與 `d2d0975` 相同 | 可建置，未部署 |

兩版的 `package.json` 都是 1.0.0。以名稱與描述篩選尊上帳號下的 repo，只找到這一個黑白棋。

文件與現況不符：

- README 的線上網址是 404。
- README 寫 MIT License，但沒有 LICENSE 檔。

## 驗證結果

| 檢查 | 結果 |
|---|---|
| OpenSpec 嚴格驗證 | ✅ 4 份通過 |
| 自動測試 | ✅ 31 條通過 |
| `npx eslint src` | ✅ 沒有錯誤 |
| 瀏覽器 1440px 與 375px 手機模擬：地獄難度切雙人 | ✅ 不顯示地獄警告與樣式；兩邊各玩一局雙人到結算（19 比 45），切回電腦仍為地獄並玩到結算（6 比 58） |
| 乾淨安裝：無 `node_modules` 的副本執行 `npm ci`（npm 10.8.2） | ✅ 1526 個套件，`package-lock.json` hash 不變 |
| 乾淨安裝後建置 | ✅ Node 24 `CI=true`、Node 18 `CI=false` 都成功 |
| 瀏覽器 1440px 與 375px：網站圖示 | ✅ `favicon.ico`、`logo192.png`、`logo512.png` 回 200 並能解碼，console 沒有 404 |
| 瀏覽器 1440px：對中等電腦 | ✅ 2 局玩到結算，27 比 37、17 比 47 |
| 瀏覽器 375px：對困難電腦 | ✅ 3 局玩到結算，31 比 33、38 比 26、24 比 40 |
| 瀏覽器：電腦跳過回合 | ✅ 5 局中遇到 2 次，都正常接續到結算 |
| 瀏覽器：1440、768、500、375、320px 版面 | ✅ 座標對齊，沒有橫向捲動 |
| `npm audit --omit=dev` | ❌ 修復前為 30 個弱點（1 嚴重、17 高、3 中、9 低），含建置工具 `react-scripts` 的依賴；本次未處理 |

主要缺口：`npm audit` 的弱點未處理。

## 重跑

在 Git Bash 執行：

```bash
npm ci
CI=true npm test
npx eslint src
CI=false npm run build
npx -y @fission-ai/openspec@2.3.0 validate --specs --strict --no-interactive
```

## 安全操作

- 遊戲不連後端，測試與本機遊玩都不會寫入正式資料。
- `npm run deploy` 會發佈到 `gh-pages`。
- push 到 `main`（包含合併 PR）會觸發部署流程，並發佈到 `gh-pages`。

本次未附資料庫截圖，原因：本專案沒有資料庫。

## 跨遊戲教訓

| 原則 | 本專案證據 | 其他遊戲 |
|---|---|---|
| 有部署紀錄不等於網站可用，要打開看 | 有部署紀錄，網址 404 | 永恆山谷、情書、記憶翻牌、詐賭巫師、西洋棋 |
| 合併前要先建置 | 加入地獄模式後無法編譯 | 記憶翻牌 |
| 用已知正確的總數驗規則 | 走法總數相符，問題因此縮小到畫面流程 | 西洋棋（找出過路兵錯誤） |
| 從玩家入口測到終局，也要測跳過回合 | 一般對局能結算，跳過時才卡死 | 記憶翻牌、西洋棋（測到終局） |
| 換回合只由一處負責，換局時取消舊計時器 | 自動跳過、手動跳過與電腦落子各自切換回合 | 未比對 |
| 提交鎖檔，用 `npm ci` 安裝 | 全新安裝取得不相容的 TypeScript | 未比對 |

## 未驗

- GitHub Actions 上的安裝、建置與部署；Node 18 只用 `npx node@18` 驗過建置，安裝用的是 Node 18 內建版本的 npm 10.8.2，但由 Node 24 執行。
- Chromium 以外的瀏覽器與實體手機；手機只用 Chromium 手機模擬（375px、觸控、3 倍像素）驗過。
- 遊戲入口站是否連到本遊戲；本機沒有該專案。
- 各份 spec 列為「讀碼得出、未實測」的項目。

## 待決

1. 是否合併並重新上線；私有 repo 能否使用 GitHub Pages 需先確認。
2. 地獄模式是否納入正式版。
