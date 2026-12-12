# AquaWealth 3D — Interactive Fish Tank Game（3D 互動養魚賺錢遊戲）

> **English** | **[繁體中文（香港）](#繁體中文香港)**

An interactive 3D Three.js aquarium game where you feed sculpted 3D fish, collect glowing coins and gems, unlock Pokémon-style Fishpedia entries & achievements, and upgrade your tank set against an IFC 81/F daytime view of Hong Kong's Victoria Harbour.

## Quick Play
- **Play Online (GitHub Pages)**: https://jackwong2882.github.io/aqua-wealth-tank/
- **Zero-setup (Offline)**: Open `index.html` directly in your browser (Three.js is bundled in `bundle.js`, works offline).
- **Local Server (Windows / macOS)**: Double-click `start-game.bat` (requires Python 3) or run:
  ```bash
  python -m http.server 8765
  ```
  *(Use `http://localhost:8765/` when testing Google Sign-In & Cloud Save.)*

## Controls
- **Left-Click inside tank**: Drop food pellets (unlimited & free; fish actively chase food when fullness `< 50%`)
- **Click coins / gems**: Collect money (`$` coins & radiant gems)
- **🔍 Fish Info (Toggle)**: Turn ON to inspect any fish's stats/glow ring or sell it (price grows with age, capped at 20% of buy price); keep OFF to feed fish or **poke Green Spotted Puffers** directly!
- **Right-Drag**: Orbit 3D camera
- **Scroll wheel**: Zoom in / out

## Features (v1.5.0)
- **Balanced Tycoon Economy**: Exponential fish scaling (`1.16^owned`), smoothly expanding payback curves (`6.7`–`22.7 min`), `$19,630` total equipment & food sinks, and zero-exploit `25%`–`85%` resale progression.
- **Lush Planted Aquascape (`src/aquascape.js`, `assets/models/aquascape_driftwood.glb`)**: Natural sunken mossy driftwood & Seiryu rock centerpiece paired with GPU-swaying Vallisneria, Amazon Swords, Rotala stems, and foreground moss tufts (base greenery included free and grows lusher with Coral Reef upgrades).
- **Fish Inspector, Custom Names & Meaningful Resale**: Toggling `🔍 Fish Info` immediately opens the inspector with `◀ / ▶` fish cycling, custom fish renaming (up to 16 chars) with crisp floating name tags over each fish, and age/level-scaled resale (`30%` up to `110%` at `Lv.5` + 20m).
- **Balanced Feeding Economy & Responsive Mobile UI**: Dropping food costs `$1/$2/$4/$7` per pellet by food grade (with a free rescue flake if broke with no coins), plus a streamlined 2-row mobile HUD, shop left/right scroll arrows, and Reset moved safely into Settings with two-step confirmation.
- **Interactive 3D Room Orange Tabby Cat (`src/cat.js`, `assets/models/orange_cat.glb`, 530 KB)**: High-detail Tripo AI orange tabby cat on a 3-step oak lounge & climbing perch beside the tank, featuring a 19-bone anatomical `SkinnedMesh` rig with 4-pass Laplacian weight smoothing, GPU facial micro-animations (blinking, ear wiggling, whisker fluttering), and 6 autonomous behaviors (walking, watching live fish, tapping glass, stretching, jumping between shelves, and lightly dipping a paw to create water ripples & bubbles). Automatically throttles in Low graphics mode and degrades gracefully on `file://`.
- **8 Sculpted 3D Fish Species (`Lv.1`–`Lv.5`, max 48 fish)**: `Golden Guppy` (`$3` base), `Neon Tetra` (`$5`), `Siamese Betta` (`$7`, 3D undulating silk-veil fins), `Reef Clownfish` (`$9`), `Green Spotted Puffer` (`$12`, poke to puff nearly 3x with long spines for 5s + 20s cooldown & funny expression), `Royal Angelfish` (`$16`), `Sapphire Discus` (`$27`), and `Golden Arowana` (`$50`) — featuring Option A+B hybrid sculpted silhouettes, procedural scale & gill textures, translucent radial-ray fins, soft rim-light glow, partial schooling, and calm bottom resting.
- **Fishpedia & Achievements (`📖`)**: Pokémon-style black silhouettes before discovery, species stories, likes, wild habitat descriptions, a 2D world habitat map, and 10 one-time coin reward achievements.
- **6 Visible 3D Tank Equipment Upgrades**: `Bubble Filter & Air Stone`, `Coral Reef & Kelp Forest`, `Full-Spectrum LED Hood`, `Sunken Treasure Chest` (launches bonus coins outward onto clear sand), `Robo-Hermit Collector` (6-legged smart collector with obstacle avoidance & anti-stuck guard), and `Thermal Glass Heater`.
- **2 Food & Care Upgrades**: Upgrade Food Quality and Multi-Pellet Drop per click.
- **IFC 81/F Victoria Harbour Window Backdrop**: Cozy sunlit room with breezy sheer curtains overlooking Lion Rock, ICC, TST skyline, shimmering water, and 5 moving harbour ships (including Star Ferry & red-sail junk).
- **Audio, Lighting & Settings (`⚙️`)**: 3 tank lighting modes (`Daylight`, `Sunset Reef`, `Abyssal Neon`), cheerful synthesized BGM & SFX, live English / 繁體中文（香港） language switcher, High / Low (Smooth) graphics toggle, and a **Real-Time FPS & Stability Monitor** inside Settings.
- **Google Sign-In & Cloud Save**: Optional Firebase Authentication + Cloud Firestore sync with local-first `localStorage` saving and offline `file://` fallback.

---

## 繁體中文（香港）

**AquaWealth 3D** 是一個使用 **Three.js** 製作的 3D 互動水族箱網頁遊戲。魚缸擺放於中環 IFC 81 樓望向香港維多利亞港的陽光窗邊，你可以親手餵養立體可愛的魚群、收集發光 `$` 金幣與寶石、解鎖寶可夢風格圖鑑及成就，並添置會**直接裝進 3D 魚缸**的設備，打造你的專屬療癒水族箱！

### 快速開始（免安裝即玩）
* **線上即玩（GitHub Pages）**：https://jackwong2882.github.io/aqua-wealth-tank/
* **雙擊離線遊玩**：直接打開 `index.html` 即可遊玩（已打包進 `bundle.js`，**離線亦可遊玩**）。
* **本機伺服器啟動**：Windows 可雙擊 `start-game.bat`，或於終端機執行：
  ```bash
  python -m http.server 8765
  ```
  *（如要測試 Google 登入與雲端存檔，請經 `http://localhost:8765/` 開啟。）*

### 操作方法
* **滑鼠左鍵點擊魚缸水內**：投放魚糧（免費無限；魚兒飽食度低於 `50%` 會主動游上來搶食）
* **滑鼠左鍵點擊金幣 / 寶石**：收集金錢
* **🔍 查看魚隻開關**：開啟後點擊魚隻會亮起選取光環，可檢視狀態或賣魚（魚齡愈高賣價愈高，最高達買入價 20%）；平時關閉可放心餵魚及**直接篤雞泡魚互動**
* **滑鼠右鍵按住拖曳**：360° 旋轉 3D 魚缸視角
* **滑鼠滾輪**：放大 / 縮小視角

### 遊戲特色與玩法（v1.5.0）
- **耐玩 Tycoon 經濟曲線**：採用指數買魚定價（`1.16^owned`）配搭 `6.7–22.7` 分鐘平滑回本曲線、`$19,630` 設備與魚糧升級資金池（Sinks），以及 `25%–85%` 無套利熟成賣魚機制，令早期爽快、中期有策略、後期耐玩。
- **自然水草造景生態（`src/aquascape.js`、`assets/models/aquascape_driftwood.glb`）**：高質青苔沉木連青龍石主景，配搭 GPU 隨水飄動苦草、亞馬遜皇冠草、宮廷草與前景莫絲草皮（免費自帶基礎綠意，購買「珊瑚礁及海草林」會變得更茂盛並冒出植物氧氣氣泡）。
- **魚隻資訊卡升級、自訂魚名與高階賣魚獲利**：點擊 `🔍 查看魚隻` 即時開啟資訊卡並支援 `◀ / ▶` 切換魚隻、自訂魚名（最多 16 字）及 3D 魚身上方懸浮顯示高對比魚名標籤；賣魚可騰出魚缸名額或於培育至 `Lv.5` 熟成後以最高 `110%` 買入價賣出獲利。
- **投糧收費平衡與手機雙行精簡介面**：投糧按粒收費（`$1/$2/$4/$7`，附零元救濟機制），頂部簡化並優化手機雙行佈局及預設收合商店，商店加入左右箭嘴捲動，重設進度安全移入設定彈窗並設兩步確認。
0. **房間 3D 互動橘貓夥伴（`src/cat.js`、`assets/models/orange_cat.glb`，僅 530 KB）**：魚缸右側設有專屬三層橡木貓爬架，高模橘貓具備 19 條解剖骨骼、GPU 自然眨眼／擺耳／動鬚微動作，會自動漫步、追蹤魚群睇魚、輕拍玻璃逗魚、伸懶腰、跳上跳落，以及喺缸頂輕點水面激起漣漪同氣泡（已為「流暢省電 Low」模式自動節流降級及支援 `file://` 優雅跳過）。
1. **全新 A+B 混合 3D 雕塑魚群（共 8 個品種・魚缸上限 48 條）**：
   * 8 種魚類：黃金孔雀魚（`$3`）、霓虹燈魚（`$5`）、**暹羅鬥魚（`$7`，真 3D 雙層流體絲綢半月長尾）**、珊瑚小丑魚（`$9`）、**雞泡魚／綠斑河豚（`$12`，平時細細呆萌露門牙，點擊「啵」一聲脹大近 3 倍出長刺 5 秒＋20 秒冷卻）**、皇家神仙魚（`$16`）、藍寶石七彩神仙（`$27`）、黃金龍魚（`$50`）。
   * 每種魚均具備流線雕塑身形、256×256 微鱗片漸層與鰓蓋細節、128×128 透光放射線魚鰭、柔和外輪廓光、兩段式擺尾、部分同種群游及缸底休息行為；進食升級（最高 `Lv.5`）可令體型長大並提升 **+25%** 掉錢價值。
2. **寶可夢風格魚類圖鑑 & 成就系統（`📖`）**：
   * 未擁有前以黑色剪影隱藏，解鎖後可閱覽小故事、喜好與 2D 世界棲息地地圖；另有 10 項一次性金幣獎勵成就。
3. **6 款實體 3D 魚缸設備**（購買後即時呈現於魚缸內）：
   * **氣泡過濾器及氣泡石**：加快魚兒消化產錢速度。
   * **珊瑚礁及海草林**：增加所有金幣與寶石價值。
   * **全光譜 LED 頂燈**：提升照明與金幣價值。
   * **沉船寶箱**：定時打開並將額外金幣／寶石向空曠沙地噴出。
   * **機械寄居蟹**：6 足立體蟹在沙床自動撿錢，具備障礙物閃避路徑與防卡死機制，不會穿模或卡在寶箱旁。
   * **恆溫玻璃加熱棒**：延長金幣留存時間並令魚兒更有活力。
4. **2 項魚糧升級**：可升級魚糧營養品質及每次點擊投糧數量。
5. **IFC 81 樓維港窗景、療癒音樂與設定面板（`⚙️`）**：
   * 窗外可見獅子山、ICC、尖沙咀天際線與 5 艘維港動態船隻（天星小輪、紅帆船、貨輪、郵輪、高速船），配搭微風吹拂半透明窗簾。
   * 支援 3 種燈光氣氛（日光 / 夕陽珊瑚礁 / 深海霓虹）、輕快療癒 BGM 與設備專屬音效、即時英文 / 繁體中文（香港）切換、高畫質 / 流暢省電模式，以及設定彈窗內的**即時 FPS 與穩定度監測**。
6. **Google 登入及雲端存檔**：可選用 Google 帳號同步進度至香港區 Cloud Firestore，同時保留本機 `localStorage` 優先存檔及離線遊玩體驗。
