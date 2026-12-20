# 世界動物探險地圖（H5P Game Map × p5.js）

第十四週作業：vibe coding 程式設計_H5P 製作網站 2（115/12/16）

## 功能

- 左邊是 **H5P 闖關地圖（Game Map）**，共 8 站。完成一站才會打開下一站：
  | 站 | 內容 | H5P 題型 |
  |---|---|---|
  | 1 | 格陵蘭的動物（閱讀） | 文字 |
  | 2 | 北極熊小測驗 | 選擇題 MultiChoice |
  | 3 | 北美洲拖曳填字 | 拖曳文字 DragText |
  | 4 | 南美洲填空題 | 填空 Blanks |
  | 5 | 非洲動物字卡 | 字卡 Dialogcards |
  | 6 | 歐亞動物判斷 | 單選題組 SingleChoiceSet |
  | 7 | 澳洲動物問答 | 單選題組 SingleChoiceSet |
  | 8 | 動物翻牌記憶 | 翻牌記憶 MemoryGame |
- 右邊是 **p5.js 探險小地圖**，和 H5P **雙向連動**：
  - H5P → p5.js：每一站的狀態用顏色表示（灰色上鎖、藍色閃爍可進入、綠色已過關並標出得分）。小探險家會走到目前打開的站。答題時會冒出「答對 +分數」或「再試試看」，整站滿分會放星星，新的一站打開時會跳出提示。上方顯示探險進度和得分條。
  - p5.js → H5P：點小地圖上的站，H5P 就打開那一站（還沒打開的站會提示「先完成前一站」）。下方按鈕有「◀ 上一站」「下一站 ▶」「看答案」「重新開始」。
- 下方是 **作答紀錄**：時間、站、題目、作答（選項代號轉成文字）、對錯、得分，可以匯出 CSV（UTF-8，Excel 不會亂碼）。
- 電腦版左右排列，手機版上下排列，不會左右捲動。

## 檔案

| 檔案 | 說明 |
|---|---|
| index.html | 網頁入口；用 h5p-standalone 載入 h5p/main（老師的載入流程沒改） |
| bridge.js | H5P ⇄ p5.js 橋樑；新增 Game Map（kind = "gm"）：stages()、goTo()、prev()/next()，以及 stage／stages／stageDone／locked／reset 事件 |
| sketch.js | p5.js 探險小地圖 |
| style.css、h5p-fix.css | 外層版面；H5P iframe 內的樣式 |
| h5p/main/ | 自己的 H5P 內容（由 H5P 官網 Game Map 範例匯入後翻成繁體中文） |
| h5p/libraries/ | Game Map 需要的 19 個函數庫（範例與用不到的函數庫已移出） |
| tools/h5p.mjs | 老師的函數庫小幫手（check / fix / import / list） |
| tools/localize_gamemap.py | 把 Game Map 內容與介面文字翻成繁體中文 |

## 執行

不能直接點兩下開啟 index.html，請用 VS Code Live Server 開啟，或在這個資料夾執行：

```
python -m http.server 8216
```

再開啟 http://localhost:8216 。

檢查函數庫：`node tools/h5p.mjs check`，結果應該是「✅ 全部通過：共需要 19 個函數庫」。
