# AquaWealth 3D — 跨裝置開發進度交接檔（macOS ↔ Windows）

> 本檔案用來記錄專案最新開發進度、Firebase 設定狀態與下一步計畫，方便喺不同電腦（macOS / Windows）之間隨時 `git pull` 無縫接力開發。
> **公開儲存庫安全守則**：本儲存庫為公開專案，嚴禁喺本檔案或任何程式碼寫入 Secret Key、Service Account JSON、Admin Token、私人電郵、本機絕對路徑或任何個人隱私資料（遵守 `GEMINI.md` 安全守則）。

---

## 1. 最新狀態總覽
- **最後更新日期**：2026-12-15
- **目前主線功能**：v1.5.1 — 橘貓頂層平台 UI 遮擋與跳躍穿板動畫全面修正（交錯三層前移貓爬架＋非對稱貓科跳躍曲線＋自然越框撈水）
- **目前階段**：已完成程式碼修正、Node 3D 物理無穿板與透視投影測試、重新打包 `bundle.js` 及本機實機瀏覽器截圖驗收，並已推送至 `origin/main`
- **最新完成重點**：修正橘貓跳上頂層平台時嘅 4 項 UI 與動畫問題——微調預設鏡頭距離與目標點（`src/main.js`）確保頂層貓耳完整避開右上 HUD；重建前移交錯式三層懸臂橡木貓爬架（`src/room.js`）杜絕起跳穿板與魚缸右前黑框切過貓身；改用非對稱貓科跳躍拋物線與自然伸爪撈水動作（`src/cat.js`），Node 測試確認 `plankClips = 0`、`minPostDist = 1.498`、`maxDelta = 0.409`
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
- [ ] **Step F — 發布新版 Firestore 安全規則（8 魚種＋自訂魚名）**：v1.3.0 已於 `firestore.rules` 擴充 `isValidFishItem` 允許選填 `name` 欄位（`<= 20` 字元）並保持 8 個魚種與 `discoveredSpecies <= 8`，請登入 Firebase Console → Firestore → Rules 貼上並發布新版 `firestore.rules`（發布前前端 `cloudSave.js` 亦已內建 `permission-denied` 自動相容降級，不會影響存檔）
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
- [x] **第 14 步（v1.2.8 橘貓 GLB 壓縮與正式併入主遊戲房間）**：
  - 建立 `scripts/compress-cat-glb.ps1`（`.NET System.Drawing` `HighQualityBicubic`），將 `orange_cat_sym_raw.glb` 重打包為 `assets/models/orange_cat.glb`（`3,541.7 KB -> 530.0 KB`，縮減 **85.0%**）並刪除冗餘原檔
  - 新增 `src/cat.js`（`RoomOrangeCat`：19 骨解剖骨架＋4 次拉普拉斯平滑＋GPU 微動作＋6 種自然互動）並更新 `src/room.js`（三層橡木貓爬架＋池化水面漣漪）及 `src/main.js`（`RoomEnvironment` IBL）
- [x] **第 15 步（v1.3.0 12 項體驗優化、手機介面重構與經濟／圖鑑修復）**：
  - **高畫質抗過曝**：為 `RoomEnvironment` IBL 設定 `environmentIntensity = 0.22`，調整高畫質 `toneMappingExposure = 0.96` 與環境／主光倍率 `0.86`（同步提升橘貓 `envMapIntensity = 1.25`），解決高畫質過亮問題
  - **頂部與手機介面重構**：頂部移除音效與重設按鈕；圖鑑按鈕加入文字標籤（`📖 圖鑑`）；手機版（`<= 768px`）重整為雙行精簡 HUD（首行僅保留餘額、魚數、設定與帳號；次行置中顯示 3 粒快捷鍵，隱藏魚糧／總收益與操作提示）且預設收合商店
  - **重設魚缸移入設定**：將重設按鈕移至設定彈窗底部「進度管理」並加入兩步式內嵌確認防誤觸
  - **商店互動修正**：收合商店時清除分頁高亮，點擊任何分頁自動展開商店；加入左右箭嘴按鈕（`‹` / `›`）及自動禁用狀態方便瀏覽
  - **投糧收費與賣魚重構**：投糧改為按粒扣錢（`$1 / $2 / $4 / $7`，顯示 `-$N` 飄字；餘額不足且無金幣魚糧時提供 1 粒免費救濟魚片防卡死）；賣魚價格調整為 `30%–110%`（隨等級＋飼養時間提升）並於資訊卡顯示百分比及「騰出名額／滿級獲利」用途說明
  - **查看魚隻升級＋自訂魚名＋圖鑑 Bug 修復**：點選 `🔍 查看魚隻` 即時打開資訊卡並預設選中首條魚，新增 `◀ / ▶` 上一條／下一條切換；支援自訂改名（最多 16 字）及於 3D 魚身上方懸浮顯示高對比魚名標籤（可於設定開關）；修復 `src/state.js` `sanitizeState` 誤 `.slice(0, 6)` 截斷第 7、8 隻魚圖鑑之 Bug
- [x] **第 16 步（v1.4.0 方案 B 自然水草造景升級）**：
  - 使用 Tripo AI 生成並透過 `scripts/compress-cat-glb.ps1` 壓縮 `assets/models/aquascape_driftwood.glb`（`3,368.4 KB -> 605.0 KB`，`-82.0%`；尚餘 **US\$1.30 / 130 credits**），載入時自動裁除方盒底座並精準平放於沙床
  - 新增 `src/aquascape.js`（`NaturalAquascape`）：繪製 512×512 葉脈透光貼圖，以 `InstancedMesh`＋GPU Vertex Shader 水流擺動打造苦草、亞馬遜皇冠草／小榕、前景莫絲草皮與青苔青龍石；並整合入 `src/tank.js` 取代舊積木海草、支援購買「珊瑚礁及海草林」分階茂盛生長及寄居蟹避障（`index.html` 升至 `?v=1.4.0`）
  - 加入立體魚群防穿模與水草防卡死機制（`src/fish.js`：`swimObstacles` 3D 避障、玻璃牆防夾內推與 1.2 秒自動脫困），並重新拉開珊瑚通道配合寄居蟹 `orbitDir`／`detourTimer` 防震盪繞道（`src/tank.js`）
- [x] **第 17 步（v1.4.1 橘貓自然動作、無穿模貓爬架與擬真貓咪音效）**：
  - 重建 `src/room.js` 三層懸臂橡木貓爬架：改為單一右後方主柱（`x = 10.45, z = -0.85`）配合層板底托架，徹底消除木柱穿過層板同貓身問題
  - 重構 `src/cat.js` 狀態機為零瞬移逐層跳躍（`_hopQueue` `0 ↔ 1 ↔ 2`），並實作 5 段式自然貓咪跳躍：`walk_edge`（行去起跳邊緣）→ `look`（慢慢抬頭／低頭望準目標層板）→ `crouch`（壓低身驅、縮起後腳儲力）→ `air`（拋物線外弧避開板邊）→ `land`（落地屈膝緩衝），加上輕微呼吸起伏
  - 於 `src/audio.js` 新增 5 款溫柔 Web Audio 擬真貓咪音效（雙共振峰「喵～」`playCatMeow`、跳躍前「brrrp?」呼嚕顫音 `playCatTrill`、伸懶腰 26 Hz 呼嚕 `playCatPurr`、輕拍玻璃 `playCatGlassTap` 及輕點水面 `playCatWaterDip`），並串接至 `src/main.js` 與 `index.html`（`?v=1.4.1`）
- [x] **第 18 步（v1.5.0 專業 Tycoon 經濟平衡重構）**：
  - **指數買魚定價（`1.16^owned`）**：於 `src/state.js` 實作 `getFishBuyCost()` 並串接至 `src/shop.js` 與 `src/main.js`；高階魚買入價重構為 `$40`–`$3,200`（第 1 條龍魚 `$3,200`、第 5 條 `$5,794`、第 10 條 `$12,169`），基礎產錢重構為 `$3`–`$48`，回本時間由 `6.7 分鐘` 平滑遞增至 `22.7 分鐘`
  - **防乘數膨脹與升級資金池（Sinks）**：設備＋魚糧全套升級總花費提升至 **`$19,630`**（設備 `$15,000`＋魚糧 `$4,630`），滿級疊加乘數由 `~7.4×` 收斂至 **`3.93×`**；寶箱週期調為 `24s / 18s`、每粒黃金魚子醬 `$8`、升級經驗改為 `level × 6`
  - **無套利賣魚（`25%–85%`）**：賣魚按基礎買入價 `25%–85%` 計算，消除任何買賣套利漏洞；`index.html` 升至 `?v=1.5.0`
- [x] **第 19 步（v1.5.1 橘貓頂層平台 UI 避讓與跳躍穿板動畫修正）**：
  - **頂層 HUD 避讓與全景構圖**：調整 `src/main.js` 預設鏡頭至 `(0, 1.85, 19.2)`、`target = (0, 0.25, 0)`、`maxDistance = 23`，並將橘貓微調縮放至 `2.35 / maxDim`，確保貓咪站立於頂層平台時雙耳位於 `1440×900` 視窗 `py ≈ 92px`（完全避開右上角 HUD 按鈕）且中層右側保留約 `38px` 邊距
  - **交錯三層前移懸臂貓爬架（零穿板、零黑框切身）**：重建 `src/room.js` 三層層板交錯佈局並前移至魚缸右側前段（`z = 2.05–2.45`，單一右後主柱 `x = 10.85, z = 0.75`），令每層起跳區正上方完全開闊無木板阻擋，同時避免魚缸右前方黑色立柱於預設透視下切過貓身與頂層平台
  - **非對稱貓科跳躍曲線與自然越框撈水**：於 `src/cat.js` 移除寫死 `+X` 外推之 `lipClear`，改以非對稱起跳／降落曲線（向上 `ux = u^1.55`, `uy = 1-(1-u)^2.45`；向下 `ux = 1-(1-u)^1.85`, `uy = u^2.15`，`dur = 0.82s`）配合平滑身體俯仰與落地朝向對齊；頂層升至 `y = 4.14` 貼齊缸頂外框（`4.10`），`dip_paw` 伸爪改為 `flScaleY = 1.06` 自然越框輕點水面並同步觸發 `(6.65, 3.76, 2.45)` 漣漪（`index.html` 升至 `?v=1.5.1`）

---

## 4. 最新對話決策與技術備忘（Chat Summary）

### 4.1 Chrome 8 FPS vs Antigravity 50 FPS 診斷備忘
- **已知現象**：正式版於 Antigravity 內置預覽可達約 50 FPS，但於 Google Chrome 打開線上版曾僅約 8 FPS。
- **可能成因**：Chrome 硬體加速關閉／退回 SwiftShader 軟件渲染、高 `devicePixelRatio` 全螢幕渲染負荷、`styles.css` 內 7 處 `backdrop-filter: blur()` 合成開銷，以及 `src/tank.js` 內 5 個透明折射 `MeshPhysicalMaterial` 材質。
- **開發約束**：之後引入 `.glb` 模型、環境反射或毛髮 Shader 時，必須嚴守 60 FPS 面數／貼圖預算，並於設定內的「流暢省電（Low）」模式自動關閉高開銷特效（如多層毛髮殼 `Shell Texturing`、`sheen` 及後製特效）。

### 4.2 Tripo AI 實測經驗與目前狀態
- **Tripo API 實測**：已建立 `scripts/tripo-gen.mjs` 串接 OpenAPI v3；實測發現 Tripo v2.5 四足自動綁骨容易遺漏或誤綁其中一隻前腳，因此最終採用 **Tripo AI 高質四足外型 `.glb` ＋ Three.js 自建 19 骨解剖骨架（`SkinnedMesh`）＋ GPU Shader 面部微動作** 混合方案，兼顧電影級外型、百分百對稱步態與單一 Draw Call 60 FPS 效能。
- **目前 API 餘額**：尚餘 **US\$1.30**（`130` credits），已透過 `.gitignore` 嚴格隔離 `.env.local` 不會上載至 GitHub，可留待日後生成精緻魚類或魚缸擺設。

### 4.3 目標規格與安全性把關
- **模型與壓縮規格**：單隻橘貓控制於 **5,000–15,000 triangles**（現為 `11,566` 面）；正式併入主遊戲前建議將貼圖縮至 **≤ `1024×1024`** 並經 Draco / Meshopt 壓縮至 **200 KB–1 MB**；若日後替換魚種，建議單種魚 **≤ 2,000 triangles** 並共用 Geometry / Material。
- **資產自託管與防錯降級**：所有 `.glb` 與貼圖必須下載後放入儲存庫內自託管（`assets/models/`），**嚴禁程式碼動態外連未知第三方網址**，避免防盜鏈、死鏈或供應鏈風險；同時須保留 `file://` 本機雙擊開檔受 CORS 限制時的優雅降級處理（確保離線不死機）。

### 4.4 下次接力第一步
1. 別忘記執行 **第 2 節 Step F**：登入 Firebase Console → Firestore → Rules 發布已更新至 8 個魚種及選填魚名之 `firestore.rules`。
2. 若需用現有餘額（US\$1.50）生成更多魚類或擺設，可於本機 `.env.local` 設定 `TRIPO_API_KEY` 後使用 `scripts/tripo-gen.mjs`。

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
