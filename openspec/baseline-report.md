# 黑白棋現況基線

在 `d2d0975` 上修復建置、回合切換、手機版面與雙人模式的地獄提示，補上鎖檔與網站圖示，修補可相容的依賴弱點並加入 PR CI，驗證日期 2026-12-06。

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
| 乾淨安裝：無 `node_modules` 的副本執行 `npm ci` | ✅ Node 18／npm 10.8.2 與 Node 24／npm 11.6.2 都裝 1513 個套件，`package-lock.json` hash 不變 |
| 乾淨安裝後照 `ci.yml` 步驟（Node 18、`CI=true`） | ✅ `eslint --max-warnings=0 src` 無錯誤、31 條測試通過、建置成功 |
| GitHub Actions PR CI | 見 PR #1 的 checks |
| 瀏覽器 1440px 與 375px：網站圖示 | ✅ `favicon.ico`、`logo192.png`、`logo512.png` 回 200 並能解碼，console 沒有 404 |
| 瀏覽器 1440px：對中等電腦 | ✅ 2 局玩到結算，27 比 37、17 比 47 |
| 瀏覽器 375px：對困難電腦 | ✅ 3 局玩到結算，31 比 33、38 比 26、24 比 40 |
| 瀏覽器：電腦跳過回合 | ✅ 5 局中遇到 2 次，都正常接續到結算 |
| 瀏覽器：1440、768、500、375、320px 版面 | ✅ 座標對齊，沒有橫向捲動 |
| `npm audit` | ⚠️ 61 → 56 個（1 嚴重、13 高、38 中、4 低）；剩下的都要破壞性升版，見下節 |

主要缺口：`react-scripts` 帶入的建置工具弱點，要換掉 CRA 才能處理。

## 依賴弱點

`react-scripts` 列在 `dependencies`，`--omit=dev` 與完整 `npm audit` 數字只差在 `gh-pages`。`npm audit fix`（不加 `--force`）不會改任何套件。

已修（不需不相容升級）：

| 套件 | 變更 | 依據 |
|---|---|---|
| `underscore`（高） | 1.13.6 → 1.13.8，用 `overrides` | `jsonpath@1.3.0`（最新版）鎖死 1.13.6；1.13.8 是同一 minor 的修補版 |
| `gh-pages` 帶入的 `glob`、`globby` 等 | `gh-pages` ^5 → ^6.3.0 | v6.0.0 changelog：只移除 Node 14 支援，其他無升級注意事項；本專案用 Node 18／24；只有 `npm run deploy` 用到 |

要破壞性升版才能修（npm 建議的修法是 `react-scripts@0.0.0`，不可用；`react-scripts` 5.0.1 已是最新版）：

| 套件 | 裝的版本 | 修好的版本 | 誰鎖住 |
|---|---|---|---|
| `websocket-driver`（嚴重） | 0.7.5 | 0.8.3 以上 | `sockjs@0.3.24` 要 `^0.7.4` |
| `webpack-dev-server` | 4.15.2 | 6.x（5.2.7 以下都有弱點） | `react-scripts` 要 `^4.6.0` |
| `webpack-dev-middleware` | 5.3.4 | 7.4.6 | `webpack-dev-server@4` 要 `^5.3.4` |
| `postcss` | 7.0.39 | 8.5.23 以上（根目錄另一份 8.5.34 已安全） | `resolve-url-loader@4` 要 `^7.0.35` |
| `svgo` | 1.3.2 | 2.8.4 | `@svgr/plugin-svgo@5` 要 `^1.2.2` |
| `nth-check` | 1.0.2 | 2.0.1 | `css-select@2` 要 `^1.0.2` |
| `serialize-javascript` | 4.0.0、6.0.2 | 7.1.3 以上 | `rollup-plugin-terser`、`css-minimizer-webpack-plugin` |
| `uuid` | 8.3.2 | 11.1.1 | `sockjs` 要 `^8.3.2` |
| `@tootallnate/once` | 1.1.2 | 2.0.1 | `http-proxy-agent` 要 `1` |
| `glob` | 7.2.3 | 14.0.6 以上 | jest 27、workbox、`rimraf@3` |

其餘列出的 jest、eslint、`@typescript-eslint`、workbox 系列都是上表的上游。這些都是建置與開發伺服器的工具；建置產物只含 `react`、`react-dom`、`web-vitals`，`webpack-dev-server`／`sockjs` 的風險只在執行 `npm start` 時存在。完整修法是把建置工具從 CRA 換成 Vite 等，屬破壞性變更，本次未做。

## 重跑

在 Git Bash 執行：

```bash
npm ci
npx eslint --max-warnings=0 src
CI=true npm test
CI=true npm run build
npm audit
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
- Chromium 以外的瀏覽器與實體手機；手機只用 Chromium 手機模擬（375px、觸控、3 倍像素）驗過。
- 遊戲入口站是否連到本遊戲；本機沒有該專案。
- 各份 spec 列為「讀碼得出、未實測」的項目。

## 待決

1. 是否合併並重新上線；私有 repo 能否使用 GitHub Pages 需先確認。
2. 地獄模式是否納入正式版。
