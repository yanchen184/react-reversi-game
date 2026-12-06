# 黑白棋現況基線

在 `d2d0975` 上修復建置、回合切換、手機版面與雙人模式的地獄提示，補上鎖檔與網站圖示，修補可相容的依賴弱點並加入 PR CI，再以 Vite 取代不再維護的 CRA，驗證日期 2026-12-06。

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
| 本次修復 | 功能與 `d2d0975` 相同，建置工具改為 Vite | 可建置，未部署 |

兩版的 `package.json` 都是 1.0.0。以名稱與描述篩選尊上帳號下的 repo，只找到這一個黑白棋。

文件與現況不符：

- README 的線上網址是 404。
- README 寫 MIT License，但沒有 LICENSE 檔。

## 驗證結果

以下為換成 Vite 後的結果（Node 24.23.0／npm 11.6.2）。

| 檢查 | 結果 |
|---|---|
| OpenSpec 嚴格驗證 | ✅ 4 份通過 |
| 乾淨安裝：無 `node_modules` 的副本執行 `npm ci` | ✅ `package-lock.json` hash 不變 |
| `npm audit` | ✅ 0 個弱點（CRA 版為 56 個：1 嚴重、13 高、38 中、4 低） |
| `npm run lint`（ESLint 10，`--max-warnings=0`） | ✅ 沒有錯誤與警告 |
| `npm test`（Vitest） | ✅ 3 個檔案、31 條通過 |
| `npm run build`（Vite） | ✅ 輸出到 `build/`，資源路徑以 `/react-reversi-game/` 開頭 |
| `npm run e2e`（Playwright：Chromium、Firefox、WebKit 桌機 1440×900，Chromium 手機 375×667，WebKit 手機 320×568） | ✅ 25 條通過：初始盤面與圖示 200、對中等與困難電腦玩到結算、雙人玩到結算、地獄提示只在對電腦時顯示，沒有頁面錯誤與橫向捲動；觸控裝置用點觸落子；每個盤面的提示等於合法步、子數正確、盤面變化可由合法落子或跳過得到，結算時雙方都無步可下且勝方正確 |
| 同一套 E2E（當時 10 條、僅 Chromium）跑 CRA 版建置結果（`f5d289e`） | ✅ 10 條通過，兩版行為一致 |
| GitHub Actions PR CI | 見 PR #1 的 checks |

換成 Vite 前已驗（CRA 版）：1440～320px 座標對齊沒有橫向捲動；電腦跳過回合 5 局中遇到 2 次，都正常接續到結算。

## 建置工具

`react-scripts` 5.0.1 已是最新版且不再維護，56 個弱點全部來自它帶入的 webpack-dev-server、sockjs、svgo、jest 27 等工具，npm 給的修法是 `react-scripts@0.0.0`，不可用。改用 Vite：

| 項目 | CRA | Vite |
|---|---|---|
| 開發與建置 | `react-scripts` 5.0.1 | `vite` 8、`@vitejs/plugin-react` 6 |
| 測試 | Jest 27（`react-scripts test`） | Vitest 5 + jsdom，測試只把 `jest.` 換成 `vi.` |
| Lint | `eslint-config-react-app`（ESLint 8） | ESLint 10 flat config：`@eslint/js` recommended、`react-hooks` 兩條規則、testing-library |
| 入口 | `public/index.html`、`%PUBLIC_URL%` | 根目錄 `index.html`、`<script type="module">` |
| 部署路徑 | `homepage` → `/react-reversi-game/` | `base: '/react-reversi-game/'`，`outDir: 'build'` |
| Node | 18 | 24（Vite 8 要 ^20.19 或 >=22.12，Vitest 5 與 jsdom 31 要 ^22.22 或 ^24.15） |
| 瀏覽器目標 | `browserslist` | Vite 預設目標 |
| `npm audit` | 56 | 0 |

`src/` 的元件副檔名改成 `.jsx`；ESLint 10 會檢查 JSX 是否用到 `import React`，因此移除沒用到的 import、一個沒用到的參數與一個多餘的初值，遊戲邏輯沒有改動。

回退：分支 `backup/cra-f5d289e` 指向最後的 CRA 版 `f5d289e`（PR CI 通過），revert 換 Vite 的 commit 即可回到 CRA。

## 重跑

在 Git Bash 以 Node 24 執行：

```bash
npm ci
npm audit
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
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

- GitHub Actions 上的部署；PR CI 的結果見 PR #1 的 checks。
- 實體手機；手機只用 Playwright 模擬（Chromium 375×667、WebKit iPhone SE 320×568，觸控）驗過。Playwright 的 WebKit 不等於 Safari。
- Vite 版沒有在 Node 22 以下跑過；CI 與部署都固定 Node 24。
- 遊戲入口站是否連到本遊戲；本機沒有該專案。
- 各份 spec 列為「讀碼得出、未實測」的項目。

## 待決

1. 是否合併並重新上線。repo 為私有，GitHub Pages 未啟用（`gh api repos/yanchen184/react-reversi-game/pages` 回 404）；私有 repo 使用 Pages 需付費方案，否則要改公開或換託管。合併後 `deploy.yml` 會推到 `gh-pages`，但網站要啟用 Pages 才會出現。
2. 地獄模式是否納入正式版。
