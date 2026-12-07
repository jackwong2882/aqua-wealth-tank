import { EQUIPMENT_CATALOG, FISH_SPECIES, FOOD_UPGRADES, MAX_FISH } from './state.js';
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
    this.shopItemsEl = document.getElementById('shop-items');
    this.shopPanelEl = document.getElementById('shop-panel');
    this.moneyEl = document.getElementById('money-display');
    this.fishCountEl = document.getElementById('fish-count-display');
    this.foodTierEl = document.getElementById('food-tier-display');
    this.earnedEl = document.getElementById('earned-display');
    this.toastContainer = document.getElementById('toast-container');

    this._bindEvents();
  }

  _bindEvents() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', String(isActive));
        });
        if (this.lastState) this.render(this.lastState);
      });
    });

    const toggleBtn = document.getElementById('btn-toggle-shop');
    toggleBtn.addEventListener('click', () => {
      const collapsed = this.shopPanelEl.classList.toggle('collapsed');
      toggleBtn.textContent = collapsed ? '▲' : '▼';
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
    this.foodTierEl.textContent = t(`up.foodQuality.t${foodIdx}`);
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
        const card = this._createCard({
          emoji: sp.emoji,
          name: t(`fish.${sp.id}.name`),
          badge: owned > 0 ? t('shop.owned', { count: owned }) : t('shop.dropBase', { amount: sp.baseCoin }),
          badgeOwned: owned > 0,
          desc: t(`fish.${sp.id}.desc`),
          btnText: atCap ? t('shop.tankFull') : t('shop.buy', { cost: sp.cost }),
          cost: sp.cost,
          disabled: atCap || state.money < sp.cost,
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
