import { EQUIPMENT_CATALOG, FISH_SPECIES, FOOD_UPGRADES, MAX_FISH, getFoodCostPerPellet, getFishBuyCost } from './state.js';
import { t } from './i18n.js';

export { MAX_FISH };

/**
 * Controls the Aquarium Shop drawer, tabs, HUD counters, and toast notifications.
 */
export class ShopUI {
  constructor({ onBuyFish, onBuyEquipment, onBuyFoodUpgrade }) {
    this.onBuyFish = onBuyFish;
    this.onBuyEquipment = onBuyEquipment;
    this.onBuyFoodUpgrade = onBuyFoodUpgrade;

    this.activeTab = 'fish';
    this.collapsed = false;
    this.shopItemsEl = document.getElementById('shop-items');
    this.shopPanelEl = document.getElementById('shop-panel');
    this.toggleBtn = document.getElementById('btn-toggle-shop');
    this.prevBtn = document.getElementById('btn-shop-prev');
    this.nextBtn = document.getElementById('btn-shop-next');
    this.moneyEl = document.getElementById('money-display');
    this.fishCountEl = document.getElementById('fish-count-display');
    this.foodTierEl = document.getElementById('food-tier-display');
    this.earnedEl = document.getElementById('earned-display');
    this.toastContainer = document.getElementById('toast-container');

    this._bindEvents();
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      this.setCollapsed(true);
    }
  }

  _syncTabHighlight() {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const isActive = !this.collapsed && b.dataset.tab === this.activeTab;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
    });
  }

  setCollapsed(collapsed) {
    this.collapsed = Boolean(collapsed);
    this.shopPanelEl.classList.toggle('collapsed', this.collapsed);
    if (this.toggleBtn) {
      this.toggleBtn.textContent = this.collapsed ? '▲' : '▼';
    }
    this._syncTabHighlight();
    if (!this.collapsed) {
      requestAnimationFrame(() => this._updateScrollNav());
    }
  }

  _updateScrollNav() {
    if (!this.shopItemsEl || !this.prevBtn || !this.nextBtn) return;
    const maxScroll = Math.max(0, this.shopItemsEl.scrollWidth - this.shopItemsEl.clientWidth);
    const cur = this.shopItemsEl.scrollLeft;
    this.prevBtn.disabled = cur <= 2;
    this.nextBtn.disabled = cur >= maxScroll - 2;
  }

  _bindEvents() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        if (this.collapsed) {
          this.setCollapsed(false);
        } else {
          this._syncTabHighlight();
        }
        if (this.lastState) this.render(this.lastState);
        if (this.shopItemsEl) this.shopItemsEl.scrollLeft = 0;
        requestAnimationFrame(() => this._updateScrollNav());
      });
    });

    this.toggleBtn?.addEventListener('click', () => {
      this.setCollapsed(!this.collapsed);
    });

    this.prevBtn?.addEventListener('click', () => {
      this.shopItemsEl?.scrollBy({ left: -240, behavior: 'smooth' });
    });

    this.nextBtn?.addEventListener('click', () => {
      this.shopItemsEl?.scrollBy({ left: 240, behavior: 'smooth' });
    });

    this.shopItemsEl?.addEventListener('scroll', () => {
      this._updateScrollNav();
    });

    window.addEventListener('resize', () => {
      this._updateScrollNav();
    });
  }

  showToast(message, isError = false) {
    const el = document.createElement('div');
    el.className = `toast${isError ? ' error' : ''}`;
    el.textContent = message;
    this.toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2600);
  }

  updateHud(state) {
    this.lastState = state;
    this.moneyEl.textContent = `$${Math.floor(state.money).toLocaleString()}`;
    this.fishCountEl.textContent = `${state.fish.length}/${MAX_FISH}`;
    const foodIdx = Math.max(0, Math.min(3, (state.upgrades.foodQuality || 1) - 1));
    const pelletCost = getFoodCostPerPellet(state);
    this.foodTierEl.textContent = `${t(`up.foodQuality.t${foodIdx}`)} ($${pelletCost})`;
    this.earnedEl.textContent = `$${Math.floor(state.totalEarned).toLocaleString()}`;

    // Refresh button disabled states without rebuilding DOM when possible
    this.shopItemsEl.querySelectorAll('[data-cost]').forEach((btn) => {
      const cost = Number(btn.dataset.cost);
      const isMax = btn.dataset.max === 'true';
      const isFishCap = btn.dataset.fishcap === 'true';
      btn.disabled = isMax || isFishCap || state.money < cost;
    });
  }

  render(state) {
    this.lastState = state;
    this.updateHud(state);
    this.shopItemsEl.innerHTML = '';

    if (this.activeTab === 'fish') {
      const counts = {};
      for (const f of state.fish) {
        counts[f.species] = (counts[f.species] || 0) + 1;
      }
      const atCap = state.fish.length >= MAX_FISH;

      Object.values(FISH_SPECIES).forEach((sp) => {
        const owned = counts[sp.id] || 0;
        const buyCost = getFishBuyCost(sp.id, owned);
        const card = this._createCard({
          emoji: sp.emoji,
          name: t(`fish.${sp.id}.name`),
          badge: owned > 0 ? t('shop.owned', { count: owned }) : t('shop.dropBase', { amount: sp.baseCoin }),
          badgeOwned: owned > 0,
          desc: t(`fish.${sp.id}.desc`),
          btnText: atCap ? t('shop.tankFull') : t('shop.buy', { cost: buyCost }),
          cost: buyCost,
          disabled: atCap || state.money < buyCost,
          maxed: false,
          fishCap: atCap,
          onClick: () => this.onBuyFish(sp.id),
        });
        this.shopItemsEl.appendChild(card);
      });
    } else if (this.activeTab === 'equipment') {
      EQUIPMENT_CATALOG.forEach((eq) => {
        const tier = state.equipment[eq.id] || 0;
        const isMax = tier >= eq.maxTier;
        const nextCost = isMax ? 0 : eq.costs[tier];

        const card = this._createCard({
          emoji: eq.emoji,
          name: t(`eq.${eq.id}.name`),
          badge: isMax ? t('shop.maxed') : t('shop.tier', { tier, max: eq.maxTier }),
          badgeOwned: tier > 0,
          desc: t(`eq.${eq.id}.desc`),
          btnText: isMax
            ? t('shop.installedMax')
            : (tier === 0 ? t('shop.install', { cost: nextCost }) : t('shop.upgrade', { cost: nextCost })),
          cost: nextCost,
          disabled: isMax || state.money < nextCost,
          maxed: isMax,
          onClick: () => this.onBuyEquipment(eq.id),
        });
        this.shopItemsEl.appendChild(card);
      });
    } else {
      FOOD_UPGRADES.forEach((up) => {
        const tier = state.upgrades[up.id] || 1;
        const isMax = tier >= up.maxTier;
        const nextCost = isMax ? 0 : up.costs[tier];
        const currentLabel = t(`up.${up.id}.t${tier - 1}`);
        const nextLabel = isMax ? currentLabel : t(`up.${up.id}.t${tier}`);

        const card = this._createCard({
          emoji: up.emoji,
          name: t(`up.${up.id}.name`),
          badge: isMax ? t('shop.maxed') : t('shop.level', { tier, max: up.maxTier }),
          badgeOwned: tier > 1,
          desc: `${t(`up.${up.id}.desc`)} ${t('shop.current', { label: currentLabel })}`,
          btnText: isMax
            ? t('shop.maxedWithLabel', { label: currentLabel })
            : t('shop.nextTier', { label: nextLabel, cost: nextCost }),
          cost: nextCost,
          disabled: isMax || state.money < nextCost,
          maxed: isMax,
          onClick: () => this.onBuyFoodUpgrade(up.id),
        });
        this.shopItemsEl.appendChild(card);
      });
    }
    requestAnimationFrame(() => this._updateScrollNav());
  }

  _createCard({ emoji, name, badge, badgeOwned, desc, btnText, cost, disabled, maxed, fishCap = false, onClick }) {
    const card = document.createElement('div');
    card.className = `shop-card${maxed ? ' maxed' : ''}`;

    const top = document.createElement('div');
    top.className = 'card-top';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'card-title-wrap';
    const emojiSpan = document.createElement('span');
    emojiSpan.className = 'card-emoji';
    emojiSpan.textContent = emoji;
    const nameSpan = document.createElement('span');
    nameSpan.className = 'card-name';
    nameSpan.textContent = name;
    titleWrap.append(emojiSpan, nameSpan);

    const badgeSpan = document.createElement('span');
    badgeSpan.className = `card-badge${badgeOwned ? ' owned' : ''}`;
    badgeSpan.textContent = badge;

    top.append(titleWrap, badgeSpan);

    const descP = document.createElement('p');
    descP.className = 'card-desc';
    descP.textContent = desc;

    const btn = document.createElement('button');
    btn.className = 'card-buy-btn';
    btn.textContent = btnText;
    btn.disabled = disabled;
    btn.dataset.cost = String(cost);
    btn.dataset.max = String(maxed);
    btn.dataset.fishcap = String(fishCap);
    btn.addEventListener('click', onClick);

    card.append(top, descP, btn);
    return card;
  }
}
