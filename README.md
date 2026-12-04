# AquaWealth 3D — Interactive Fish Tank Game（3D 互動養魚賺錢遊戲）

> **English** | **[繁體中文（香港）](#繁體中文香港)**

An interactive 3D Three.js aquarium game where you feed fish with your mouse, collect the coins and gems they drop, and buy visible 3D equipment to upgrade your tank.

## Quick Play
- **Zero-setup**: Open `index.html` directly in your browser (Three.js is bundled in `bundle.js`, works offline).
- **Local Server (Windows)**: Double-click `start-game.bat` (requires Python 3) or run:
  ```bash
  python -m http.server 8765
  ```

## Controls
- **Left-Click inside tank**: Drop food pellets (unlimited & free)
- **Click coins / gems**: Collect money
- **Right-Drag**: Orbit 3D camera
- **Scroll wheel**: Zoom in / out

## Features
- **6 Fish Species** (`Golden Guppy`, `Neon Tetra`, `Reef Clownfish`, `Royal Angelfish`, `Sapphire Discus`, `Golden Arowana`) with growth leveling (`Lv.1`–`Lv.5`, max 24 fish)
- **7 Visible 3D Tank Equipment Upgrades** (`Bubble Filter & Air Stone`, `Coral Reef & Kelp Forest`, `Full-Spectrum LED Hood`, `Sunken Treasure Chest`, `Robo-Hermit Collector`, `Auto-Feeder Arm`, `Thermal Glass Heater`)
- **Food & Care Upgrades**: Food quality, multi-pellet drops per click, and cursor coin magnet
- **Tank Controls**: 3 camera presets (`Front`, `Angle`, `Top`), 3 lighting modes (`Daylight`, `Sunset Reef`, `Abyssal Neon`), synthesized Web Audio SFX, and automatic `localStorage` saving

---

## 繁體中文（香港）

**AquaWealth 3D** 是一個使用 **Three.js** 製作的 3D 互動水族箱網頁遊戲。你可以用滑鼠親手餵魚、執起魚兒吃飽後「拉」出來的金幣與寶石，再用賺到的錢購買各式各樣會**直接裝進 3D 魚缸**的設備，打造你的自動生財水族箱！

### 快速開始（免安裝即玩）
* **直接雙擊遊玩（最簡單）**：直接雙擊打開 `index.html` 即可在瀏覽器遊玩（已將 Three.js 打包進 `bundle.js`，**無需安裝 Python 或伺服器，離線亦可遊玩**）。
* **本機伺服器啟動（Windows）**：雙擊 `start-game.bat`（需已安裝 Python 3），或執行：
  ```bash
  python -m http.server 8765
  ```

### 操作方法
* **滑鼠左鍵點擊魚缸水內**：投放魚糧（免費無限投放）
* **滑鼠左鍵點擊金幣 / 寶石**：收集金錢
* **滑鼠右鍵按住拖曳**：360° 旋轉 3D 魚缸視角
* **滑鼠滾輪**：放大 / 縮小視角

### 遊戲特色與玩法
1. **餵魚 ➔ 拉錢 ➔ 升級循環**：
   * 魚兒吃飽消化約數秒後，會從尾巴後方掉出金幣或寶石（記得在消失前點擊收集）。
   * 魚兒進食會累積經驗升級（最高 `Lv.5`），體型變大之餘，每升一級掉落的金錢價值亦會提升 **+25%**。
2. **6 種可購買魚類**（魚缸上限 24 條）：
   * 黃金孔雀魚（`Golden Guppy`）、霓虹燈魚（`Neon Tetra`）、珊瑚小丑魚（`Reef Clownfish`）、皇家神仙魚（`Royal Angelfish`）、藍寶石七彩神仙（`Sapphire Discus`）、黃金龍魚（`Golden Arowana`）。
3. **7 款實體 3D 魚缸設備**（購買後會即時顯示在魚缸中）：
   * **氣泡過濾器及氣泡石**：加快魚兒消化產錢速度。
   * **珊瑚礁及海草林**：增加所有金幣與寶石價值。
   * **全光譜 LED 頂燈**：提升照明效果及金幣價值。
   * **沉船寶箱**：定時自動打開並噴出額外金幣及寶石。
   * **機械寄居蟹**：在沙地上自動爬行幫你撿錢。
   * **自動餵食臂**：魚兒肚餓時自動投放魚糧。
   * **恆溫玻璃加熱棒**：延長金幣留存時間並令魚兒游得更有活力。
4. **魚糧與工具升級、燈光及自動存檔**：
   * 可升級魚糧品質、每次點擊投糧數量及滑鼠吸金磁鐵。
   * 支援 3 種視角快捷鍵（正面 / 斜角 / 俯視）、3 種燈光氣氛（日光 / 夕陽珊瑚礁 / 深海霓虹）、內置合成音效及瀏覽器 `localStorage` 自動存檔。
