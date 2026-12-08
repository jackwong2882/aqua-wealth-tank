# AquaWealth 3D — 跨裝置開發進度交接檔（macOS ↔ Windows）

> 本檔案用來記錄專案最新開發進度、Firebase 設定狀態與下一步計畫，方便喺不同電腦（macOS / Windows）之間隨時 `git pull` 無縫接力開發。
> **公開儲存庫安全守則**：本儲存庫為公開專案，嚴禁喺本檔案或任何程式碼寫入 Secret Key、Service Account JSON、Admin Token、私人電郵、本機絕對路徑或任何個人隱私資料（遵守 `GEMINI.md` 安全守則）。

---

## 1. 最新狀態總覽
- **最後更新日期**：2026-12-09
- **目前主線功能**：v1.2.7 — 新增「暹羅鬥魚」（3D 雙層流體絲綢長尾）及「雞泡魚」（深墨綠斑點＋門牙搞笑臉＋點擊發脹 5 秒／冷卻 20 秒互動）
- **目前階段**：已完成實作、本機實測並推送至 GitHub Pages（`main` 已更新至 `v1.2.7`；`firestore.rules` 已擴充至 8 個魚種，記得於 Firebase Console 貼上發布新版規則）
- **最新 WIP 與畫質升級方向**：背景 3D 橘貓純程式碼幾何 Demo（`demo-orange-cat.html`）已存檔；經評估後決定改用專業外部 `.glb` 模型（Tripo AI / Meshy AI / 免費 CC0）配合 Three.js `RoomEnvironment` IBL 光照提升 3D 畫質，目前正選定模型來源，待取得 `.glb` 後即於預覽頁接駁實測
- **已定案架構**：
  - **託管平台**：GitHub Pages（`https://jackwong2882.github.io/aqua-wealth-tank/`）
  - **登入與資料庫**：Firebase Authentication（Google Sign-In，`prompt: 'select_account'` 彈窗揀帳號）+ Cloud Firestore（Hong Kong / `asia-east2`）
  - **目前範圍**：純個人雲端存檔（Local-First 本機優先 + 節流雲端同步，同時保持雙擊 `index.html` 離線降級可玩）

---

## 2. Firebase Console 設定進度檢查表（雲端設定，任何電腦登入 Console 均可查看）

請登入 [Firebase Console](https://console.firebase.google.com/) 核對以下項目：

- [x] **Step A — 建立 Firebase 專案**：已建立專案
- [x] **Step B — 註冊 Web 應用程式（`</>`）**：已取得公開的 `firebaseConfig`
- [x] **Step C — 啟用 Authentication → Google 登入**：已啟用 Google Sign-in
- [x] **Step D — 確認授權網域拼寫（Authorized domains）**：`localhost` 及 **`jackwong2882.github.io`** 均已加入
- [x] **Step E — 建立 Cloud Firestore 資料庫**：已於香港區域建立資料庫
- [ ] **Step F — 發布新版 Firestore 安全規則（已更新至 8 魚種）**：之前 6 魚種規則曾發布，v1.2.7 已於 `firestore.rules` 加入 `'betta'`、`'puffer'` 並將 `discoveredSpecies.size()` 上限由 6 升至 8，請登入 Firebase Console → Firestore → Rules 貼上並發布新版 `firestore.rules`
- [ ] **Step G（建議）— API Key 網域白名單**：於 Google Cloud Credentials 為前端 Web API Key 加入 HTTP Referrer 限制（`localhost` 與 `https://jackwong2882.github.io/*`）

---

## 3. 程式碼實作進度檢查表

- [x] **第 1 步**：建立 `package.json`（`three`、`firebase`、`esbuild`）並填入 `src/firebaseConfig.js`
- [x] **第 2 步**：建立 `firestore.rules`（驗證 `request.auth.uid`、魚數量上限最初 `<= 24` 並已於第 8 步／Step F 擴充至 `<= 48`、等級 `1–5`、設備階級上限、`money <= totalEarned + 100` 數值守恆與最短 3 秒寫入節流）
- [x] **第 3 步**：完成 `src/auth.js` 與 `src/cloudSave.js`（Google 彈窗揀帳號登入／登出、Dirty Flag + 30 秒節流雲端同步、4.5 秒最短寫入間隔、`file://` 離線優雅降級）
- [x] **第 4 步**：更新 `src/state.js` 實作訪客槽／帳號槽 `localStorage` 隔離、資料清洗（`sanitizeState`）與進度比對
- [x] **第 5 步**：更新 `index.html`、`styles.css`、`src/main.js` 加入 HUD Google 登入按鈕、頭像（僅允許 `https://`）、名稱（`textContent` 防 XSS）、同步狀態按鈕、本機 vs 雲端衝突選擇彈窗及離開頁面自動補存
- [x] **第 6 步**：已重新打包 `bundle.js`，完成 `http://localhost:8765` UAT 並 `git push` 上線 GitHub Pages
- [x] **第 7 步（Settings & 雙語）**：新增 `src/i18n.js`（依系統語言自動預設 `English` / `繁體中文`）、`src/prefs.js`（獨立本機偏好 `aquawealth_3d_prefs_v1`，不影響 `firestore.rules`）、`⚙️` 設定彈窗（語言、音效開關與音量滑桿、High/Low 畫質模式、飄浮 `+$` 開關、提示列開關），並重新打包 `bundle.js`
- [x] **第 8 步（v1.2.0 魚隻管理、圖鑑成就、明亮水體與 BGM）**：
  - 頂部加入「🔍 查看魚隻」模式切換按鈕（關閉時餵魚唔會誤觸魚隻），開啟後可點選魚隻亮起光環、查看資訊卡及年齡遞增賣魚（嚴格封頂買入價 20%），魚缸上限擴充至 `48` 條；並精簡移除頂部 3 個視角按鈕
  - 修正魚兒飽食度低於 `50%` 先會主動游去搶食，並保持自然原色（移除飢餓變綠效果）
  - 新增 `src/fishpedia.js` 寶可夢風格黑影圖鑑（小故事、喜好、棲息地＋2D 世界分佈地圖）與 10 項成就系統
  - 新增 `src/room.js` 居家窗邊 3D 背景（暖木櫃檯、盆栽與魚糧罐、窗框＋白雲＋隨微風輕飄動嘅半透明窗簾），配合 `src/tank.js` 明亮透光玻璃與水底光柱、可愛呆萌魚面容、缸底休息及部分同種群游
  - 擴充 `src/audio.js` 提高輕快療癒背景音樂（BGM）音量並加入設備專屬音效
- [x] **第 9 步（v1.2.2 平衡與 3D 細節升級）**：
  - 移除「自動餵食臂」及「吸金磁鐵滑鼠」，保留雲端 `autoFeeder: 0` / `coinMagnet: 1` 欄位相容已發布之 `firestore.rules`
  - 魚兒拉錢基礎產量下調至 20%（`$3 / $5 / $9 / $16 / $27 / $50`）
  - 重製高亮度發光 `$` 金幣與寶石光暈貼圖（`src/items.js`）
  - 升級機械寄居蟹 6 足模型與沙床障礙物圓形閃避路徑，杜絕穿模寶箱、氣泡石與珊瑚（`src/tank.js`）
  - 升級窗外風景為 **中環 IFC 81 樓望向香港維多利亞港日間海景**（獅子山、ICC、尖沙咀天際線與 5 艘動態航行船隻，含天星小輪及紅帆船）
- [x] **第 10 步（v1.2.3 金幣方向與寄居蟹防卡死修復）**：
  - 修正金幣雙面 `$` 圖示改為直立顯示（`src/items.js`）
  - 沉船寶箱金幣改為向外徑向噴出並自動推離沙床障礙物，同時於機械寄居蟹加入 `stuckTimer` 防卡死保護（`src/tank.js`）
- [x] **第 11 步（v1.2.4 魚類 3D 模型 A + B 混合微調升級）**：
  - 於 `src/fish.js` 實作 6 種魚流線雕塑身形＋側向 UV、256×256 微鱗片漸層與鰓蓋細節貼圖、128×128 透光放射線魚鰭、柔和淡青外輪廓發光殼（`rimShell`）與兩段式擺尾
  - 全魚種共用快取幾何與 `CanvasTexture`、零每幀記憶體配置，維持 48 條魚滿缸穩定 60 FPS
- [x] **第 12 步（v1.2.5–v1.2.6 設定彈窗即時 FPS 監測與啟動防護）**：
  - 於 `⚙️` 設定彈窗加入每 400 ms 節流採樣之即時 FPS / 幀耗時（ms）及三色穩定度標籤（僅在設定開啟時更新 `textContent`，支援英／繁中）
  - 修正 `src/main.js` 內 FPS 欄位初始化順序並加上 `Number.isFinite` 防護，同步將 `index.html` 資源版本更新至 `?v=1.2.6`
- [x] **第 13 步（v1.2.7 新增暹羅鬥魚與互動雞泡魚）**：
  - 於 `src/state.js`、`src/fishpedia.js`、`src/i18n.js` 新增 `betta`（`$120`／基礎 `$7`）及 `puffer`（`$200`／基礎 `$12`），集齊魚種成就更新為 8 種，並同步更新 `firestore.rules`
  - 於 `src/fish.js` 實作鬥魚真 3D 雙層流體波浪半月尾／背／臀／腹飄帶（預配置 `Float32Array`、零每幀分配）與雞泡魚深墨綠斑紋＋搞笑門牙嘴臉＋雙色超長尖刺及模式 B 狀態機（脹 5 秒＋冷卻 20 秒，純娛樂防刷錢）
  - 於 `src/audio.js` 與 `src/main.js` 加入雞泡魚發脹／縮氣音效、氣泡特效及非查看模式下點擊觸發發脹互動
- [ ] **第 14 步（進行中 WIP — 背景 3D 橘貓預覽 Demo 與 3D 畫質升級）**：
  - 已建立獨立預覽頁 `demo-orange-cat.html`、`demo-orange-cat.src.js`、`demo-orange-cat-bundle.js`（未改動正式遊戲檔案），實作 4,200+ 筆觸虎斑毛髮＋`sheen`、7 種隨機自然行為（慢慢行、望魚缸、拍玻璃、伸懶腰、反肚皮瞓覺、跳落／跳上檯、側架輕點水面撈魚與水波紋）
  - 檢視預覽後確認「純程式碼幾何體砌貓」有先天美術天花板，決定將橘貓（及後續重點 3D 資產）改用外部專業 `.glb` 模型 + `GLTFLoader` + `AnimationMixer` + `RoomEnvironment` IBL 環境反射光照；待取得 `.glb` 後先於 `demo-orange-cat.html` 驗證畫質與幀率，測試滿意再併入 `src/room.js` 及清理預覽檔

---

## 4. 最新對話決策與技術備忘（Chat Summary）

### 4.1 Chrome 8 FPS vs Antigravity 50 FPS 診斷備忘
- **已知現象**：正式版於 Antigravity 內置預覽可達約 50 FPS，但於 Google Chrome 打開線上版曾僅約 8 FPS。
- **可能成因**：Chrome 硬體加速關閉／退回 SwiftShader 軟件渲染、高 `devicePixelRatio` 全螢幕渲染負荷、`styles.css` 內 7 處 `backdrop-filter: blur()` 合成開銷，以及 `src/tank.js` 內 5 個透明折射 `MeshPhysicalMaterial` 材質。
- **開發約束**：之後引入 `.glb` 模型、環境反射或毛髮 Shader 時，必須嚴守 60 FPS 面數／貼圖預算，並於設定內的「流暢省電（Low）」模式自動關閉高開銷特效（如多層毛髮殼 `Shell Texturing`、`sheen` 及後製特效）。

### 4.2 3D 畫質升級路線共識
- **核心策略**：純 Code 幾何體難以塑造自然有機生物與真實毛髮；改為 **「專業 `.glb` 骨骼模型 + Three.js `RoomEnvironment` IBL 光照（可視效能選配帶距離 LOD 的 Shell Texturing 毛髮 Shader）」**。
- **模型生成與來源比較（目前待定中）**：
  - **Tripo AI**：四足動物自動綁骨＋動畫表現佳，拓撲較乾淨；本機暫未設 `TRIPO_API_KEY`，且 Marketplace 未有官方插件，需自行登入 Tripo Studio（`https://studio.tripo3d.ai`）生成匯出，或於本機環境變數設定 Key（**嚴禁將任何 API Key 寫入前端或提交上 Git**）。
  - **Meshy AI**：風格化 PBR 貼圖質感強，且 Marketplace 提供官方 Meshy 插件；目前正比較官方定價與方案。
  - **免費 CC0 替代方案**：**Poly Pizza / Quaternius**（免費 CC0 帶走路／待機動畫之 3D 貓 `.glb`）、**Sketchfab**（篩選可下載 `.glb` 且符合 CC0 / CC-BY 授權）、**Poly Haven**（免費 CC0 HDRI 環境圖與木紋／石材 PBR 貼圖）。若需客製「伸懶腰」、「反肚皮瞓覺」、「輕點水面」等專屬動作，可將 `.glb` 匯入免費 **Blender** 補動作再用 `gltf-transform`（Draco / Meshopt）壓縮。

### 4.3 目標規格與安全性把關
- **模型與壓縮規格**：單隻橘貓 `.glb` 控制於 **5,000–15,000 triangles**、貼圖尺寸 **≤ `1024×1024`**，經 Draco / Meshopt 壓縮至 **200 KB–1 MB**；若日後替換魚種，建議單種魚 **≤ 2,000 triangles** 並共用 Geometry / Material。
- **資產自託管與防錯降級**：所有 `.glb` 與貼圖必須下載後放入儲存庫內自託管（例如 `assets/models/`），**嚴禁程式碼動態外連未知第三方網址**，避免防盜鏈、死鏈或供應鏈風險；同時須保留 `file://` 本機雙擊開檔受 CORS 限制時的優雅降級處理（確保離線不死機）。
- **橘貓四足綁骨生成參考 Prompt**：
  ```text
  Cute fluffy orange tabby cat with warm ginger fur stripes, white chest and white paws, big expressive emerald-green eyes, pink nose, standing symmetrically on all four paws in neutral pose facing forward, stylized Pixar 3D game character, clean topology, soft fur texture
  ```

### 4.4 下次接力第一步
1. 選定模型來源（Tripo AI / Meshy / CC0 模型庫）並將壓縮後之橘貓 `.glb` 放進 `assets/models/`。
2. 於 `demo-orange-cat.html` 接駁 `GLTFLoader` + `AnimationMixer` + `RoomEnvironment` IBL，檢查實際畫質及低高畫質設定下之 FPS 表現。
3. 別忘記執行 **第 2 節 Step F**：登入 Firebase Console → Firestore → Rules 發布已更新至 8 個魚種之 `firestore.rules`。

---

## 5. 換機接力指引（macOS / Windows）

### 開始開發前：
```bash
git pull origin main
npm install
```
然後先閱讀 `GEMINI.md` 同本檔案 `PROGRESS.md` 即可接續開發。

### 重新打包（修改任何 `src/*.js` 後必須執行）：
```bash
npm run build
```

### 本機測試伺服器（測試 Google 登入必用 `localhost`，不可用 `file://`）：
- **macOS**：`python3 -m http.server 8765` → 打開 `http://localhost:8765/`
- **Windows**：雙擊 `start-game.bat` 或 `python -m http.server 8765` → 打開 `http://localhost:8765/`

### 結束開發離開電腦前：
1. 如有改動 `src/*.js` 或 `styles.css`，務必執行 `npm run build` 重新打包 `bundle.js`，並更新 `index.html` 的 `?v=1.2.x` 快取版本參數（確保 GitHub Pages 即時生效）。
2. 更新本檔案 `PROGRESS.md`（及如有功能變動一併更新 `README.md`）的進度與「最新狀態總覽」。
3. Commit 並 `git push origin main`，等另一部電腦可以直接接力。
