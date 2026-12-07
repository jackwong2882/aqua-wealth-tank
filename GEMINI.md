# AquaWealth 3D — 專案開發核心守則

## 1. 語言與溝通
- 一律使用**繁體中文**（適合香港讀者用語）回覆。

## 2. 防作弊與安全性（Security & Anti-Cheat）
- **永不信任前端傳來的數值**：凡涉及金錢、排行榜、帳號進度、抽獎或購買驗證，必須在後端或資料庫安全規則（如 Firestore Security Rules）驗證身分（`request.auth.uid`）、數值合理範圍與請求頻率。
- **零私密金鑰暴露**：禁止在前端程式碼寫入 Secret Key、Admin Token 或私有 API 憑證。
- **防範 XSS 注入**：將動態資料寫入畫面時一律優先使用 `textContent`，避免把未經處理的字串直接拼進 `innerHTML`。

## 3. 效能與 60 FPS 流暢度（Performance）
- **保護主渲染迴圈**：在 Three.js 每幀 `update()` / `animate()` 內，避免高頻建立 `new Vector3()`、重複建立 `Geometry` 或 `Material`；共用幾何體與材質應快取重用，物件移除時要確實清理引用。
- **控制實體與粒子數量上限**：避免無上限生成粒子、食物或生物導致掉幀與記憶體膨脹。
- **節流 I/O 與 DOM 操作**：雲端存檔、`localStorage` 讀寫與 UI 大面積重繪必須做節流（Throttle / Debounce），嚴禁每幀頻繁重建 DOM。

## 4. 方案設計前檢查
- 提出新功能或架構方案時，先簡要評估並說明可能存在的**作弊風險**與**效能瓶頸**及對應對策。
- 若修改 `src/*.js` 或 `styles.css`，記得重新打包 `bundle.js` 以維持雙擊 `index.html` 離線可玩，並於推上 GitHub Pages 前更新 `index.html` 的 `?v=1.2.x` 快取參數。
- 若調整商店項目或存檔欄位，須核對已發布的 `firestore.rules` 結構（保留相容欄位或同步更新規則並發布）。
