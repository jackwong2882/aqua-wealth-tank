/**
 * Lightweight bilingual i18n module (English & Traditional Chinese - Hong Kong).
 * All UI strings are written via textContent to prevent XSS.
 */
export const SUPPORTED_LANGS = ['en', 'zh-HK'];

export function detectSystemLang() {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language || 'en'];
  for (const code of candidates) {
    if (typeof code === 'string' && code.toLowerCase().startsWith('zh')) {
      return 'zh-HK';
    }
  }
  return 'en';
}

const MESSAGES = {
  en: {
    // HUD Stats
    'hud.balance': 'Balance',
    'hud.fish': 'Fish',
    'hud.food': 'Food',
    'hud.earned': 'Earned',
    'hud.balanceTitle': 'Your Aquarium Funds',
    'hud.fishTitle': 'Living Fish in Tank',
    'hud.foodTitle': 'Current Food Grade',
    'hud.earnedTitle': 'Total Coins Collected',

    // HUD Controls
    'btn.front': 'Front',
    'btn.angle': 'Angle',
    'btn.top': 'Top',
    'btn.frontTitle': 'Front View',
    'btn.angleTitle': 'Isometric Angle',
    'btn.topTitle': 'Top-Down View',
    'btn.lightTitle': 'Cycle Tank Lighting',
    'btn.soundTitle': 'Toggle Sound',
    'btn.resetTitle': 'Reset Tank Progress',
    'btn.settingsTitle': 'Game Settings',

    // Light Modes
    'light.daylight': '☀️ Daylight',
    'light.sunset': '🌅 Sunset',
    'light.abyss': '🌌 Abyssal',

    // Hint Banner
    'hint.part1': 'Left-Click',
    'hint.part2': ' tank to drop food • ',
    'hint.part3': 'Click',
    'hint.part4': ' coins/gems to collect • ',
    'hint.part5': 'Right-Drag',
    'hint.part6': ' to orbit camera',

    // Auth & Account Dropdown
    'auth.signIn': 'Sign in',
    'auth.signingIn': 'Signing in...',
    'auth.localOnly': 'Local',
    'auth.signInTitle': 'Sign in with Google to save progress in the cloud',
    'auth.localOnlyTitle': 'Offline local save only. Open via GitHub Pages or localhost for Google Cloud Save.',
    'auth.accountTitle': 'Account & Cloud Save',
    'auth.saveNow': '☁️ Save to Cloud Now',
    'auth.signOut': '↪ Sign out',
    'auth.synced': '☁️ Synced to Google Cloud',
    'auth.saving': '☁️ Saving to Google Cloud...',
    'auth.pending': '☁️ Sync pending...',
    'auth.syncError': '⚠️ Sync failed — click below to retry',

    // Save Conflict Modal
    'conflict.title': 'Choose Aquarium Progress',
    'conflict.subtitle': 'Both your Google Cloud save and this device have aquarium progress. Pick which one to keep:',
    'conflict.cloudHeader': '☁️ Google Cloud Save',
    'conflict.localHeader': '💻 This Device (Local)',
    'conflict.loadCloud': 'Load Cloud Save',
    'conflict.keepLocal': 'Keep Local & Upload',
    'conflict.summary': 'Balance: ${money}\nFish: {fish}/{maxFish}\nEquipment Upgrades: {eq}\nTotal Earned: ${earned}',
    'conflict.savedTime': 'Last saved: {time}',
    'conflict.savedUnknown': 'Saved time: unknown',

    // Settings Modal
    'settings.title': '⚙️ Game Settings',
    'settings.closeLabel': 'Close settings',
    'settings.secLanguage': 'Language',
    'settings.languageLabel': 'Display Language',
    'settings.secAudio': 'Audio',
    'settings.soundEffects': 'Sound Effects',
    'settings.volume': 'Volume',
    'settings.secGraphics': 'Graphics & Display',
    'settings.graphicsQuality': 'Graphics Quality',
    'settings.graphicsHint': 'Switch to Low if the tank feels laggy on your device.',
    'settings.qualityHigh': 'High',
    'settings.qualityLow': 'Low (Smooth)',
    'settings.floatingPopups': 'Floating +$ Popups',
    'settings.controlHints': 'Control Hint Banner',
    'settings.on': 'On',
    'settings.off': 'Off',

    // Shop
    'shop.title': 'Aquarium Shop',
    'shop.tabFish': '🐠 Fish',
    'shop.tabEquipment': '⚙️ Equipment',
    'shop.tabFood': '🍤 Food & Care',
    'shop.toggleTitle': 'Collapse/Expand Shop',
    'shop.owned': 'Owned: {count}',
    'shop.dropBase': '${amount} drop',
    'shop.tankFull': 'Tank Full',
    'shop.buy': 'Buy — ${cost}',
    'shop.maxed': 'MAXED',
    'shop.tier': 'Tier {tier}/{max}',
    'shop.installedMax': 'Installed (Max)',
    'shop.install': 'Install — ${cost}',
    'shop.upgrade': 'Upgrade — ${cost}',
    'shop.level': 'Lv {tier}/{max}',
    'shop.current': 'Current: {label}.',
    'shop.maxedWithLabel': 'Maxed ({label})',
    'shop.nextTier': '{label} — ${cost}',

    // Fish Species
    'fish.guppy.name': 'Golden Guppy',
    'fish.guppy.desc': 'Cheerful starter swimmer. Eats eagerly and drops Gold Coins ($14 base).',
    'fish.tetra.name': 'Neon Tetra',
    'fish.tetra.desc': 'Fast glowing reef swimmer. Drops Radiant Silver Coins ($26 base).',
    'fish.clownfish.name': 'Reef Clownfish',
    'fish.clownfish.desc': 'Bold striped favorite. Produces hefty Gold Coins ($46 base).',
    'fish.angelfish.name': 'Royal Angelfish',
    'fish.angelfish.desc': 'Graceful tall fins. Digests gourmet pellets into Emerald Coins ($78 base).',
    'fish.discus.name': 'Sapphire Discus',
    'fish.discus.desc': 'Luminous jewel fish. Drops shimmering Aqua Gems ($135 base).',
    'fish.arowana.name': 'Golden Arowana',
    'fish.arowana.desc': 'Legendary dragon fish. Drops Star Diamonds ($250 base)!',

    // Equipment
    'eq.airStone.name': 'Bubble Filter & Air Stone',
    'eq.airStone.desc': 'Adds a 3D filter tower & air stone stream. Fish digest food 22% faster per tier.',
    'eq.reefDecor.name': 'Coral Reef & Kelp Forest',
    'eq.reefDecor.desc': 'Grows swaying kelp & glowing corals in the tank. +20% money value per tier.',
    'eq.ledLamp.name': 'Full-Spectrum LED Hood',
    'eq.ledLamp.desc': 'Mounts an overhead reef light bar with bright water caustics. +15% coin value & faster leveling.',
    'eq.treasureChest.name': 'Sunken Treasure Chest',
    'eq.treasureChest.desc': 'Animated chest on the sandbed that periodically opens and ejects bonus coins & gems.',
    'eq.collectorCrab.name': 'Robo-Hermit Collector',
    'eq.collectorCrab.desc': 'Scuttles along the sandbed automatically collecting fallen money for you!',
    'eq.autoFeeder.name': 'Auto-Feeder Arm',
    'eq.autoFeeder.desc': 'Tank-mounted dispenser that drops pellets automatically when fish are hungry.',
    'eq.heater.name': 'Thermal Glass Heater',
    'eq.heater.desc': 'Keeps water cozy: dropped coins last 60% longer on the sandbed and fish swim livelier.',

    // Food & Care Upgrades
    'up.foodQuality.name': 'Food Quality',
    'up.foodQuality.desc': 'Richer pellets boost coin value by +28% per tier and fill fish faster.',
    'up.foodQuality.t0': 'Basic Flakes',
    'up.foodQuality.t1': 'Shrimp Pellets',
    'up.foodQuality.t2': 'Spirulina Feast',
    'up.foodQuality.t3': 'Golden Caviar',

    'up.multiDrop.name': 'Feeder Pinch Size',
    'up.multiDrop.desc': 'Drop multiple food pellets with every click to feed a whole school at once.',
    'up.multiDrop.t0': '1 Pellet / Click',
    'up.multiDrop.t1': '2 Pellets / Click',
    'up.multiDrop.t2': '3 Pellets / Click',
    'up.multiDrop.t3': '5 Pellets / Click',

    'up.coinMagnet.name': 'Money Magnet Cursor',
    'up.coinMagnet.desc': 'Tier 2 collects coins on hover; Tier 3 pulls nearby coins right to your cursor!',
    'up.coinMagnet.t0': 'Click to Collect',
    'up.coinMagnet.t1': 'Hover Collect',
    'up.coinMagnet.t2': 'Wide Vacuum Magnet',

    // Toasts & Confirmations
    'confirm.resetCloud': 'Reset your aquarium to the starter tank? This will also overwrite your Google Cloud save.',
    'confirm.resetLocal': 'Reset your aquarium to the starter tank?',
    'toast.resetDone': 'Aquarium reset to starter tank!',
    'toast.offlineCloudHint': 'Open via GitHub Pages or localhost (start-game.bat) for Google Cloud Save.',
    'toast.popupBlocked': 'Popup blocked! Allow popups to sign in with Google.',
    'toast.unauthorizedDomain': 'This domain is not authorized in Firebase Auth settings.',
    'toast.networkError': 'Network error while connecting to Google.',
    'toast.signInFailed': 'Google sign-in failed. Please try again.',
    'toast.cloudSaved': 'Aquarium progress saved to Google Cloud!',
    'toast.syncScheduled': 'Sync scheduled — retrying shortly.',
    'toast.signedOut': 'Signed out. Switched back to guest tank.',
    'toast.signOutFailed': 'Failed to sign out. Please try again.',
    'toast.signedInCreated': 'Signed in as {name}! Cloud save created.',
    'toast.welcomeBack': 'Welcome back, {name}! Cloud save loaded.',
    'toast.loadedCloud': 'Loaded your Google Cloud aquarium!',
    'toast.keptLocal': 'Kept local aquarium and synced to Google Cloud!',
    'toast.cloudOffline': 'Could not reach Cloud Save. Using local save for now.',
    'toast.tankCap': 'Tank is at maximum capacity ({max} fish)!',
    'toast.needMoneyFish': 'Need ${cost} for {name}!',
    'toast.addedFish': 'Added {name} to your tank!',
    'toast.needMoneyEq': 'Need ${cost} to install {name}!',
    'toast.upgradedEq': '{name} upgraded to Tier {tier}!',
    'toast.needMoneyUp': 'Need ${cost} for {name}!',
    'toast.unlockedUp': 'Unlocked {label}!',
  },

  'zh-HK': {
    // HUD Stats
    'hud.balance': '餘額',
    'hud.fish': '魚隻',
    'hud.food': '魚糧',
    'hud.earned': '總收益',
    'hud.balanceTitle': '目前水族箱資金',
    'hud.fishTitle': '魚缸內魚隻數量',
    'hud.foodTitle': '目前魚糧等級',
    'hud.earnedTitle': '累計收集總金額',

    // HUD Controls
    'btn.front': '正面',
    'btn.angle': '斜角',
    'btn.top': '俯視',
    'btn.frontTitle': '正面視角',
    'btn.angleTitle': '斜角視角',
    'btn.topTitle': '俯視視角',
    'btn.lightTitle': '切換魚缸燈光',
    'btn.soundTitle': '開關音效',
    'btn.resetTitle': '重設魚缸進度',
    'btn.settingsTitle': '遊戲設定',

    // Light Modes
    'light.daylight': '☀️ 日光',
    'light.sunset': '🌅 夕陽',
    'light.abyss': '🌌 深海',

    // Hint Banner
    'hint.part1': '左鍵點擊',
    'hint.part2': '魚缸投放魚糧 • ',
    'hint.part3': '點擊',
    'hint.part4': '金幣／寶石收集 • ',
    'hint.part5': '右鍵拖曳',
    'hint.part6': '旋轉視角',

    // Auth & Account Dropdown
    'auth.signIn': '登入',
    'auth.signingIn': '登入中...',
    'auth.localOnly': '本機',
    'auth.signInTitle': '使用 Google 帳號登入以啟用雲端存檔',
    'auth.localOnlyTitle': '離線本機存檔模式。請透過 GitHub Pages 或 localhost 開啟以使用 Google 雲端存檔。',
    'auth.accountTitle': '帳號與雲端存檔',
    'auth.saveNow': '☁️ 立即儲存至雲端',
    'auth.signOut': '↪ 登出帳號',
    'auth.synced': '☁️ 已同步至 Google 雲端',
    'auth.saving': '☁️ 正在儲存至雲端...',
    'auth.pending': '☁️ 等待同步中...',
    'auth.syncError': '⚠️ 同步失敗 — 請按下方重試',

    // Save Conflict Modal
    'conflict.title': '選擇要保留嘅魚缸進度',
    'conflict.subtitle': '你嘅 Google 雲端同呢部裝置都有不同進度，請揀選要保留邊一份：',
    'conflict.cloudHeader': '☁️ Google 雲端存檔',
    'conflict.localHeader': '💻 本機裝置存檔',
    'conflict.loadCloud': '載入雲端進度',
    'conflict.keepLocal': '保留本機並上傳',
    'conflict.summary': '餘額：${money}\n魚隻：{fish}/{maxFish}\n已升級設備：{eq}\n總收益：${earned}',
    'conflict.savedTime': '最後存檔：{time}',
    'conflict.savedUnknown': '存檔時間：未知',

    // Settings Modal
    'settings.title': '⚙️ 遊戲設定',
    'settings.closeLabel': '關閉設定',
    'settings.secLanguage': '語言',
    'settings.languageLabel': '顯示語言',
    'settings.secAudio': '音效',
    'settings.soundEffects': '遊戲音效',
    'settings.volume': '音量大小',
    'settings.secGraphics': '畫面與顯示',
    'settings.graphicsQuality': '畫質模式',
    'settings.graphicsHint': '如果覺得畫面微卡，可切換至「流暢省電」。',
    'settings.qualityHigh': '高畫質',
    'settings.qualityLow': '流暢省電',
    'settings.floatingPopups': '飄浮 +$ 加錢特效',
    'settings.controlHints': '頂部操作提示列',
    'settings.on': '開啟',
    'settings.off': '關閉',

    // Shop
    'shop.title': '水族商店',
    'shop.tabFish': '🐠 魚類',
    'shop.tabEquipment': '⚙️ 設備',
    'shop.tabFood': '🍤 魚糧工具',
    'shop.toggleTitle': '收合／展開商店',
    'shop.owned': '已擁有：{count}',
    'shop.dropBase': '基礎 $${amount}'.replace('$$', '$'),
    'shop.tankFull': '魚缸已滿',
    'shop.buy': '購買 — ${cost}',
    'shop.maxed': '已滿級',
    'shop.tier': '第 {tier}/{max} 階',
    'shop.installedMax': '已安裝（滿級）',
    'shop.install': '安裝 — ${cost}',
    'shop.upgrade': '升級 — ${cost}',
    'shop.level': 'Lv {tier}/{max}',
    'shop.current': '目前：{label}。',
    'shop.maxedWithLabel': '已滿級（{label}）',
    'shop.nextTier': '{label} — ${cost}',

    // Fish Species
    'fish.guppy.name': '黃金孔雀魚',
    'fish.guppy.desc': '活潑入門魚，食慾旺盛並會掉落金幣（基礎 $14）。',
    'fish.tetra.name': '霓虹燈魚',
    'fish.tetra.desc': '游速極快嘅發光珊瑚魚，掉落閃耀銀幣（基礎 $26）。',
    'fish.clownfish.name': '珊瑚小丑魚',
    'fish.clownfish.desc': '人氣條紋海魚，消化後產出高價值金幣（基礎 $46）。',
    'fish.angelfish.name': '皇家神仙魚',
    'fish.angelfish.desc': '優雅高鰭造型，消化高級魚糧產出翡翠幣（基礎 $78）。',
    'fish.discus.name': '藍寶石七彩神仙',
    'fish.discus.desc': '散發寶石光澤嘅名貴魚種，掉落海藍寶石（基礎 $135）。',
    'fish.arowana.name': '黃金龍魚',
    'fish.arowana.desc': '傳說級鎮缸神魚，會掉落星鑽寶石（基礎 $250）！',

    // Equipment
    'eq.airStone.name': '氣泡過濾器及氣泡石',
    'eq.airStone.desc': '安裝 3D 過濾塔與氣泡石，每階加快魚兒消化產錢速度 22%。',
    'eq.reefDecor.name': '珊瑚礁及海草林',
    'eq.reefDecor.desc': '喺魚缸種植擺動海草與發光珊瑚，每階提升金錢價值 +20%。',
    'eq.ledLamp.name': '全光譜 LED 頂燈',
    'eq.ledLamp.desc': '架設頂部水族燈條照亮水底焦散，每階金幣價值 +15%。',
    'eq.treasureChest.name': '沉船寶箱',
    'eq.treasureChest.desc': '放置於沙床上，定時自動打開並噴出額外金幣及寶石。',
    'eq.collectorCrab.name': '機械寄居蟹',
    'eq.collectorCrab.desc': '喺沙地上自動爬行，幫你自動執起掉落嘅金幣同寶石！',
    'eq.autoFeeder.name': '自動餵食臂',
    'eq.autoFeeder.desc': '裝喺魚缸邊嘅自動投糧器，魚兒肚餓時會自動餵食。',
    'eq.heater.name': '恆溫玻璃加熱棒',
    'eq.heater.desc': '保持舒適水溫：金幣留存時間延長 60%，魚兒游得更有活力。',

    // Food & Care Upgrades
    'up.foodQuality.name': '魚糧品質',
    'up.foodQuality.desc': '更營養嘅魚糧每階提升金幣價值 +28%，並令魚兒更快食飽。',
    'up.foodQuality.t0': '基礎魚片',
    'up.foodQuality.t1': '鮮蝦顆粒',
    'up.foodQuality.t2': '螺旋藻大餐',
    'up.foodQuality.t3': '黃金魚子醬',

    'up.multiDrop.name': '單次投糧量',
    'up.multiDrop.desc': '每次點擊投放更多魚糧，一次過餵飽成群魚仔。',
    'up.multiDrop.t0': '每次 1 粒',
    'up.multiDrop.t1': '每次 2 粒',
    'up.multiDrop.t2': '每次 3 粒',
    'up.multiDrop.t3': '每次 5 粒',

    'up.coinMagnet.name': '吸金磁鐵滑鼠',
    'up.coinMagnet.desc': '第 2 階滑過即自動撿錢；第 3 階會將附近金幣吸向滑鼠！',
    'up.coinMagnet.t0': '點擊收集',
    'up.coinMagnet.t1': '滑過即收集',
    'up.coinMagnet.t2': '大範圍磁鐵吸金',

    // Toasts & Confirmations
    'confirm.resetCloud': '確定要將魚缸重設返初始狀態？如果你已登入，雲端存檔亦會一併重設。',
    'confirm.resetLocal': '確定要將魚缸重設返初始狀態？',
    'toast.resetDone': '魚缸已重設為初始狀態！',
    'toast.offlineCloudHint': '請透過 GitHub Pages 或本機伺服器（start-game.bat）開啟以使用 Google 雲端存檔。',
    'toast.popupBlocked': '彈出視窗被封鎖！請允許彈出視窗以進行 Google 登入。',
    'toast.unauthorizedDomain': '此網域尚未加入 Firebase Auth 授權清單。',
    'toast.networkError': '連線至 Google 時發生網絡錯誤，請檢查網絡。',
    'toast.signInFailed': 'Google 登入失敗，請稍後再試。',
    'toast.cloudSaved': '魚缸進度已儲存至 Google 雲端！',
    'toast.syncScheduled': '已排程同步，稍後會自動重試。',
    'toast.signedOut': '已登出，已切換回本機訪客魚缸。',
    'toast.signOutFailed': '登出失敗，請稍後再試。',
    'toast.signedInCreated': '已登入為 {name}！已建立雲端存檔。',
    'toast.welcomeBack': '歡迎返嚟，{name}！已載入雲端存檔。',
    'toast.loadedCloud': '已載入你嘅 Google 雲端魚缸！',
    'toast.keptLocal': '已保留本機進度並同步至 Google 雲端！',
    'toast.cloudOffline': '暫時無法連接雲端存檔，先使用本機進度。',
    'toast.tankCap': '魚缸已達上限（最多 {max} 條魚）！',
    'toast.needMoneyFish': '需要 ${cost} 先可以買 {name}！',
    'toast.addedFish': '已加入 {name} 到你嘅魚缸！',
    'toast.needMoneyEq': '需要 ${cost} 先可以安裝 {name}！',
    'toast.upgradedEq': '{name} 已升級至第 {tier} 階！',
    'toast.needMoneyUp': '需要 ${cost} 先可以升級 {name}！',
    'toast.unlockedUp': '已解鎖「{label}」！',
  },
};

let currentLang = 'en';

export function setLang(lang) {
  currentLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = currentLang;
  }
  return currentLang;
}

export function getLang() {
  return currentLang;
}

export function t(key, params = null) {
  const dict = MESSAGES[currentLang] || MESSAGES.en;
  let str = dict[key] !== undefined ? dict[key] : (MESSAGES.en[key] ?? key);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}
