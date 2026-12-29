import {
  ARMOR_TIERS,
  BUFF_META,
  CONSUMABLE_META,
  MAX_FORGE_LEVEL,
  RARITY_META,
  RUNE_META,
  SKILL_CONFIGS,
  WEAPON_TIERS,
} from './game/config';
import { GameEngine } from './game/engine';
import {
  getArmorForgeCost,
  getSkillUpgradeCost,
  getWeaponForgeCost,
} from './game/progression';
import type {
  ConsumableId,
  DialogPayload,
  DifficultyMode,
  EquipmentSlot,
  GameMode,
  SkillId,
  UISnapshot,
} from './game/types';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

// Progressive enhancement for <dialog closedby="any"> on Safari
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]').forEach((dialog) => {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  });
}

const canvas = byId<HTMLCanvasElement>('game-canvas');
const hud = byId<HTMLElement>('hud');
const titleScreen = byId<HTMLElement>('title-screen');
const dangerVignette = byId<HTMLElement>('danger-vignette');
const btnContinue = byId<HTMLButtonElement>('btn-continue');
const toastArea = byId<HTMLElement>('toast-area');

const dialogs: Record<string, HTMLDialogElement> = {
  dialog: byId<HTMLDialogElement>('dialog-modal'),
  upgrade: byId<HTMLDialogElement>('upgrade-modal'),
  inventory: byId<HTMLDialogElement>('inventory-modal'),
  shop: byId<HTMLDialogElement>('shop-modal'),
  settings: byId<HTMLDialogElement>('settings-modal'),
  pause: byId<HTMLDialogElement>('pause-modal'),
  gameover: byId<HTMLDialogElement>('gameover-modal'),
  victory: byId<HTMLDialogElement>('victory-modal'),
};

let activeUpgradeTab: 'weapon' | 'armor' | 'skills' = 'weapon';
let activeShopTab: 'buy' | 'sell' = 'buy';
let latestSnap: UISnapshot | null = null;
let syncingDialogs = false;

function syncDialogs(mode: GameMode): void {
  syncingDialogs = true;
  for (const [key, dlg] of Object.entries(dialogs)) {
    const shouldOpen = mode === key;
    if (shouldOpen && !dlg.open) {
      dlg.showModal();
    } else if (!shouldOpen && dlg.open) {
      dlg.close();
    }
  }
  syncingDialogs = false;
}

// Keep engine state aligned when user dismisses native <dialog> via Esc or backdrop
for (const [key, dlg] of Object.entries(dialogs)) {
  dlg.addEventListener('close', () => {
    dlg.returnValue = '';
    if (syncingDialogs) return;
    if (['upgrade', 'inventory', 'shop', 'dialog', 'pause'].includes(key)) {
      engine.setMode('playing');
    } else if (key === 'settings') {
      engine.setMode(latestSnap?.mode === 'title' ? 'title' : 'playing');
    }
  });
}

function showToast(text: string, tone: 'normal' | 'good' | 'warn' = 'normal'): void {
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.textContent = text;
  toastArea.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function showDialog(payload: DialogPayload): void {
  byId('dialog-tag').textContent = payload.tag;
  byId('dialog-title').textContent = payload.title;
  byId('dialog-body').textContent = payload.body;

  const symbolsEl = byId('dialog-symbols');
  if (payload.symbols && payload.symbols.length > 0) {
    symbolsEl.classList.remove('hidden');
    symbolsEl.innerHTML = payload.symbols
      .map((s, idx) => {
        const meta = RUNE_META[s];
        const arrow = idx < payload.symbols!.length - 1 ? '<span class="symbol-arrow">→</span>' : '';
        return `<div class="symbol-pill"><span class="glyph" style="color:${meta.color}">${meta.glyph}</span><span>${meta.name}</span></div>${arrow}`;
      })
      .join('');
  } else {
    symbolsEl.classList.add('hidden');
    symbolsEl.innerHTML = '';
  }
}

function renderUpgradePanel(snap: UISnapshot): void {
  const prog = snap.progression;
  const stats = snap.derivedStats;
  byId('upg-gold').textContent = String(prog.gold);
  byId('upg-shards').textContent = String(prog.shards);
  byId('upg-essence').textContent = String(prog.essence);
  byId('upgrade-context-label').textContent = snap.atCampfire
    ? 'API UNGGUN · SIMPAN & PULIHKAN'
    : 'MENU TEMPA CEPAT';
  byId('btn-heal-campfire').classList.toggle('hidden', !snap.atCampfire);
  byId('btn-next-level').classList.toggle('hidden', !snap.canAdvanceLevel);

  byId('upgrade-stats-strip').innerHTML = `
    <div class="stat-box"><span>Damage</span><strong>${stats.damage}</strong></div>
    <div class="stat-box"><span>Max HP</span><strong>${stats.maxHp}</strong></div>
    <div class="stat-box"><span>Defense</span><strong>${stats.defense}</strong></div>
    <div class="stat-box"><span>Critical</span><strong>${Math.round(stats.critChance * 100)}%</strong></div>
    <div class="stat-box"><span>Lifesteal</span><strong>${Math.round(stats.lifesteal * 100)}%</strong></div>
    <div class="stat-box"><span>Tahan Racun</span><strong>${Math.round(stats.poisonResist * 100)}%</strong></div>
  `;

  const body = byId('upgrade-body');
  if (activeUpgradeTab === 'weapon') {
    const curWeapon = WEAPON_TIERS[prog.weaponTier];
    const forgeCost = getWeaponForgeCost(prog.weaponTier, prog.weaponForge);
    const forgeMaxed = prog.weaponForge >= MAX_FORGE_LEVEL;
    body.innerHTML =
      `<div class="upg-item current-tier">
        <div>
          <div class="upg-item-head"><span class="upg-item-title">Tempa ${curWeapon.name}</span><span class="upg-tier-tag">+${prog.weaponForge}/${MAX_FORGE_LEVEL}</span></div>
          <p class="upg-item-desc">+${4 + curWeapon.tier * 2} Damage/level.</p>
        </div>
        <div class="upg-cost-row"><span>${forgeMaxed ? 'Maksimal' : `◆ ${forgeCost} Shards`}</span>
          <button type="button" class="btn primary small-btn" data-act="weaponForge" ${forgeMaxed || prog.shards < forgeCost ? 'disabled' : ''}>${forgeMaxed ? 'MAX' : 'Tempa'}</button>
        </div>
      </div>` +
      WEAPON_TIERS.map((w) => {
        const owned = w.tier <= prog.weaponTier;
        const isNext = w.tier === prog.weaponTier + 1;
        const canBuy = isNext && prog.shards >= w.shardCost && prog.essence >= w.essenceCost;
        return `<div class="upg-item ${owned ? 'equipped' : ''}">
          <div>
            <div class="upg-item-head"><span class="upg-item-title">${w.name}</span><span class="upg-tier-tag">Tier ${w.tier + 1}</span></div>
            <p class="upg-item-desc">${w.desc}<br/><strong>DMG ${w.damage} · CRIT ${Math.round(w.critChance * 100)}%</strong></p>
          </div>
          <div class="upg-cost-row">
            <span>${owned ? 'Dimiliki' : `◆ ${w.shardCost}${w.essenceCost ? ` · ✦ ${w.essenceCost}` : ''}`}</span>
            <button type="button" class="btn ${isNext ? 'primary' : 'secondary'} small-btn" data-act="weaponTier" ${!canBuy ? 'disabled' : ''}>${owned ? 'Aktif' : isNext ? 'Buat' : 'Terkunci'}</button>
          </div>
        </div>`;
      }).join('');
  } else if (activeUpgradeTab === 'armor') {
    const curArmor = ARMOR_TIERS[prog.armorTier];
    const forgeCost = getArmorForgeCost(prog.armorTier, prog.armorForge);
    const forgeMaxed = prog.armorForge >= MAX_FORGE_LEVEL;
    body.innerHTML =
      `<div class="upg-item current-tier">
        <div>
          <div class="upg-item-head"><span class="upg-item-title">Kuatkan ${curArmor.name}</span><span class="upg-tier-tag">+${prog.armorForge}/${MAX_FORGE_LEVEL}</span></div>
          <p class="upg-item-desc">+12 Max HP &amp; daya tahan zirah per level.</p>
        </div>
        <div class="upg-cost-row"><span>${forgeMaxed ? 'Maksimal' : `◆ ${forgeCost} Shards`}</span>
          <button type="button" class="btn primary small-btn" data-act="armorForge" ${forgeMaxed || prog.shards < forgeCost ? 'disabled' : ''}>${forgeMaxed ? 'MAX' : 'Kuatkan'}</button>
        </div>
      </div>` +
      ARMOR_TIERS.map((a) => {
        const owned = a.tier <= prog.armorTier;
        const isNext = a.tier === prog.armorTier + 1;
        const canBuy = isNext && prog.shards >= a.shardCost && prog.essence >= a.essenceCost;
        return `<div class="upg-item ${owned ? 'equipped' : ''}">
          <div>
            <div class="upg-item-head"><span class="upg-item-title">${a.name}</span><span class="upg-tier-tag">Tier ${a.tier + 1}</span></div>
            <p class="upg-item-desc">${a.desc}<br/><strong>+${a.maxHpBonus} HP · DEF ${a.defense} · Racun -${Math.round(a.poisonResist * 100)}%</strong></p>
          </div>
          <div class="upg-cost-row">
            <span>${owned ? 'Dimiliki' : `◆ ${a.shardCost}${a.essenceCost ? ` · ✦ ${a.essenceCost}` : ''}`}</span>
            <button type="button" class="btn ${isNext ? 'primary' : 'secondary'} small-btn" data-act="armorTier" ${!canBuy ? 'disabled' : ''}>${owned ? 'Aktif' : isNext ? 'Buat' : 'Terkunci'}</button>
          </div>
        </div>`;
      }).join('');
  } else {
    body.innerHTML = SKILL_CONFIGS.map((sk) => {
      const curLv = prog.skills[sk.id] ?? 0;
      const maxed = curLv >= sk.maxLevel;
      const cost = getSkillUpgradeCost(sk.id, curLv);
      return `<div class="upg-item ${maxed ? 'maxed' : ''}">
        <div>
          <div class="upg-item-head"><span class="upg-item-title">${sk.hotkey ? `[${sk.hotkey}] ` : ''}${sk.name}</span><span class="upg-tier-tag">Lv ${curLv}/${sk.maxLevel}</span></div>
          <p class="upg-item-desc">${sk.desc}</p>
        </div>
        <div class="upg-cost-row"><span>${maxed ? 'Maksimal' : `◆ ${cost} Shards`}</span>
          <button type="button" class="btn primary small-btn" data-act="skill" data-skill="${sk.id}" ${maxed || prog.shards < cost ? 'disabled' : ''}>${maxed ? 'MAX' : 'Tingkatkan'}</button>
        </div>
      </div>`;
    }).join('');
  }

  body.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      engine.performUpgradeAction(
        btn.dataset.act as 'weaponTier' | 'weaponForge' | 'armorTier' | 'armorForge' | 'skill',
        btn.dataset.skill as SkillId | undefined
      );
    });
  });
}

function renderInventoryPanel(snap: UISnapshot): void {
  const prog = snap.progression;
  byId('inv-gold').textContent = String(prog.gold);
  byId('inv-keys').textContent = String(prog.keys);
  byId('inv-count').textContent = String(prog.inventory.length);

  const slots: { key: EquipmentSlot; label: string }[] = [
    { key: 'weapon', label: 'Senjata Bonus' },
    { key: 'armor', label: 'Armor Bonus' },
    { key: 'relic1', label: 'Relic 1' },
    { key: 'relic2', label: 'Relic 2' },
  ];

  byId('inv-equipped-grid').innerHTML = slots
    .map(({ key, label }) => {
      const it = prog.equipped[key];
      if (!it) {
        return `<div class="upg-item"><span class="upg-tier-tag">${label}</span><p class="upg-item-desc">Kosong — buka peti atau beli di Kaelen.</p></div>`;
      }
      const rm = RARITY_META[it.rarity];
      return `<div class="upg-item" style="border-color:${rm.color}88;background:${rm.bg}">
        <div>
          <div class="upg-item-head"><span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span><span class="upg-tier-tag">${rm.label}</span></div>
          <p class="upg-item-desc">${it.affixes.map((a) => a.label).join(' · ')}</p>
        </div>
        <div class="upg-cost-row">
          <span>${label}</span>
          <button type="button" class="btn secondary small-btn" data-unequip="${key}">Lepas</button>
        </div>
      </div>`;
    })
    .join('');

  byId('inv-bag-grid').innerHTML =
    prog.inventory.length === 0
      ? `<p class="muted">Tas masih kosong. Jelajahi peti tersembunyi, kalahkan Monster Elit, atau kunjungi Toko Kaelen.</p>`
      : prog.inventory
          .map((it) => {
            const rm = RARITY_META[it.rarity];
            return `<div class="upg-item" style="border-color:${rm.color}77;background:${rm.bg}">
              <div>
                <div class="upg-item-head"><span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span><span class="upg-tier-tag">${rm.label}</span></div>
                <p class="upg-item-desc">${it.affixes.map((a) => a.label).join(' · ')}</p>
              </div>
              <div class="upg-cost-row">
                <button type="button" class="btn primary small-btn" data-equip="${it.id}">Pasang</button>
                <button type="button" class="btn ghost small-btn" data-sell="${it.id}">Jual ${it.sellValue}g</button>
              </div>
            </div>`;
          })
          .join('');

  document.querySelectorAll<HTMLButtonElement>('[data-unequip]').forEach((b) =>
    b.addEventListener('click', () => engine.unequipSlot(b.dataset.unequip as EquipmentSlot))
  );
  document.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((b) =>
    b.addEventListener('click', () => engine.equipInventoryItem(b.dataset.equip!))
  );
  document.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((b) =>
    b.addEventListener('click', () => engine.sellItem(b.dataset.sell!))
  );
}

function renderShopPanel(snap: UISnapshot): void {
  byId('shop-gold').textContent = String(snap.gold);
  const rerollBtn = byId<HTMLButtonElement>('btn-shop-reroll');
  rerollBtn.textContent = `Reroll (${snap.shopRerollCost}g)`;
  rerollBtn.disabled = snap.gold < snap.shopRerollCost;

  const body = byId('shop-body');
  if (activeShopTab === 'buy') {
    body.innerHTML = snap.shopStock
      .map((entry) => {
        const rm = RARITY_META[entry.rarity];
        return `<div class="upg-item" style="border-color:${rm.color}66;background:${rm.bg}">
          <div>
            <div class="upg-item-head"><span class="upg-item-title" style="color:${rm.color}">${entry.icon} ${entry.name}</span><span class="upg-tier-tag">${rm.label}</span></div>
            <p class="upg-item-desc">${entry.desc}</p>
          </div>
          <div class="upg-cost-row">
            <span style="color:#ffd257">● ${entry.priceGold} Gold</span>
            <button type="button" class="btn primary small-btn" data-buy="${entry.id}" ${entry.sold || snap.gold < entry.priceGold ? 'disabled' : ''}>${entry.sold ? 'Terjual' : 'Beli'}</button>
          </div>
        </div>`;
      })
      .join('');
    body.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) =>
      b.addEventListener('click', () => engine.buyShopEntry(b.dataset.buy!))
    );
  } else {
    body.innerHTML =
      snap.progression.inventory.length === 0
        ? `<p class="muted">Tidak ada item di tas untuk dijual.</p>`
        : snap.progression.inventory
            .map((it) => {
              const rm = RARITY_META[it.rarity];
              return `<div class="upg-item" style="border-color:${rm.color}77;background:${rm.bg}">
                <div>
                  <div class="upg-item-head"><span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span><span class="upg-tier-tag">${rm.label}</span></div>
                  <p class="upg-item-desc">${it.affixes.map((a) => a.label).join(' · ')}</p>
                </div>
                <div class="upg-cost-row">
                  <span style="color:#ffd257">+${it.sellValue} Gold</span>
                  <button type="button" class="btn secondary small-btn" data-sell-shop="${it.id}">Jual</button>
                </div>
              </div>`;
            })
            .join('');
    body.querySelectorAll<HTMLButtonElement>('[data-sell-shop]').forEach((b) =>
      b.addEventListener('click', () => engine.sellItem(b.dataset.sellShop!))
    );
  }
}

function renderConsumables(snap: UISnapshot): void {
  const order: ConsumableId[] = ['potion', 'elixir_atk', 'lantern_oil', 'antidote', 'smoke_bomb'];
  const el = byId('consumable-bar');
  el.innerHTML = order
    .map((id, idx) => {
      const m = CONSUMABLE_META[id];
      const qty = snap.consumables[id] ?? 0;
      return `<button type="button" class="cons-slot ${qty <= 0 ? 'empty' : ''}" data-cons="${id}" aria-label="${m.name} (${qty})">
        <span class="cons-qty">${qty}</span>
        <span class="cons-icon" style="color:${m.color}">${m.icon}</span>
        <span class="cons-key">${idx + 1}</span>
      </button>`;
    })
    .join('');
  el.querySelectorAll<HTMLButtonElement>('[data-cons]').forEach((b) =>
    b.addEventListener('click', () => engine.useConsumable(b.dataset.cons as ConsumableId))
  );
}

function updateUI(snap: UISnapshot): void {
  latestSnap = snap;
  titleScreen.classList.toggle('hidden', snap.mode !== 'title');
  hud.classList.toggle('hidden', snap.mode === 'title' || snap.mode === 'victory');
  syncDialogs(snap.mode);

  btnContinue.classList.toggle('hidden', !engine.hasSavedGame());
  dangerVignette.classList.toggle('pulse', snap.lowHp);

  byId('hud-level-badge').textContent = `Level ${snap.levelIndex + 1} · ${snap.levelName}`;
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const hpFill = byId('hud-hp-fill');
  hpFill.style.transition = hpPct >= 99.5 ? 'none' : '';
  hpFill.style.width = `${hpPct}%`;
  byId('hud-hp-text').textContent = `${snap.hp} / ${snap.maxHp}`;
  byId('hud-stamina-fill').style.width = `${(snap.stamina / Math.max(1, snap.maxStamina)) * 100}%`;
  byId('hud-oil-fill').style.width = `${snap.lanternOil}%`;
  byId('hud-oil-text').textContent = `${snap.lanternOil}%`;

  byId('hud-gold').textContent = String(snap.gold);
  byId('hud-shards').textContent = String(snap.shards);
  byId('hud-essence').textContent = String(snap.essence);
  byId('hud-keys').textContent = String(snap.keys);
  byId('hud-weapon-name').textContent = snap.weaponName.split(' ')[0];
  byId('hud-objective-text').textContent = snap.objective;
  byId('mute-icon').textContent = snap.muted ? '✕' : '♪';

  // Active buffs / debuffs strip
  byId('hud-effects').innerHTML = snap.effects
    .map((ef) => {
      const m = BUFF_META[ef.kind];
      return `<span class="effect-pill ${ef.isDebuff ? 'debuff' : ''}" style="color:${m.color}">${m.icon} ${m.name} ${Math.ceil(ef.duration)}d</span>`;
    })
    .join('');

  byId('cd-parry').style.height = `${(snap.cooldowns.parry / Math.max(0.1, snap.cooldowns.parryMax)) * 100}%`;
  byId('cd-dash').style.height = `${(1 - snap.dashReadyRatio) * 100}%`;
  byId('cd-q').style.height = `${(snap.cooldowns.q / Math.max(0.1, snap.cooldowns.qMax)) * 100}%`;
  byId('cd-e').style.height = `${(snap.cooldowns.e / Math.max(0.1, snap.cooldowns.eMax)) * 100}%`;
  byId('cd-r').style.height = `${(snap.cooldowns.r / Math.max(0.1, snap.cooldowns.rMax)) * 100}%`;

  const bossWrap = byId('boss-bar-wrap');
  bossWrap.classList.toggle('hidden', !snap.bossActive);
  if (snap.bossActive) {
    byId('boss-name').textContent = snap.bossName;
    byId('boss-subtitle').textContent = snap.bossSubtitle;
    byId('boss-hp-fill').style.width = `${Math.max(0, (snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100)}%`;
    const hintEl = byId('boss-hint');
    hintEl.textContent = snap.bossHint;
    hintEl.classList.toggle('hidden', !snap.bossHint);
  }

  const promptEl = byId('interact-prompt');
  if (snap.mode === 'playing' && snap.interactPrompt) {
    byId('interact-text').textContent = snap.interactPrompt;
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }

  renderConsumables(snap);

  if (snap.mode === 'upgrade') renderUpgradePanel(snap);
  if (snap.mode === 'inventory') renderInventoryPanel(snap);
  if (snap.mode === 'shop') renderShopPanel(snap);
  if (snap.mode === 'settings') {
    byId<HTMLSelectElement>('sel-difficulty').value = snap.settings.difficulty;
    byId<HTMLInputElement>('chk-oil').checked = snap.settings.lanternOilEnabled;
    byId<HTMLInputElement>('chk-weather').checked = snap.settings.weatherEnabled;
    byId<HTMLInputElement>('chk-shake').checked = snap.settings.reducedShake;
  }

  if (snap.mode === 'victory') {
    const mins = Math.floor(snap.runStats.elapsedSeconds / 60);
    const secs = Math.floor(snap.runStats.elapsedSeconds % 60);
    byId('victory-stats').innerHTML = `
      <div class="victory-stat"><strong>${snap.runStats.enemiesDefeated}</strong><span>Monster Kalah</span></div>
      <div class="victory-stat"><strong>${snap.runStats.chestsOpened}</strong><span>Peti Dibuka</span></div>
      <div class="victory-stat"><strong>${snap.runStats.parriesLanded}</strong><span>Parry Sukses</span></div>
      <div class="victory-stat"><strong>${snap.runStats.elitesDefeated}</strong><span>Elit Ditebas</span></div>
      <div class="victory-stat"><strong>${snap.runStats.bossesDefeated}</strong><span>Bos Kalah</span></div>
      <div class="victory-stat"><strong>${mins}m ${secs}d</strong><span>Waktu</span></div>
    `;
  }
}

const engine = new GameEngine(canvas, {
  onSnapshot: updateUI,
  onToast: showToast,
  onDialog: showDialog,
});

// Wire buttons
byId('btn-start').addEventListener('click', () => engine.startNewGame());
btnContinue.addEventListener('click', () => engine.continueGame());
byId('btn-title-settings').addEventListener('click', () => engine.setMode('settings'));
byId('btn-dialog-close').addEventListener('click', () => engine.closeDialog());
byId('btn-upgrade-hud').addEventListener('click', () => engine.toggleOverlay('upgrade', false));
byId('btn-upgrade-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-resume-play').addEventListener('click', () => engine.setMode('playing'));
byId('btn-heal-campfire').addEventListener('click', () => engine.healAtCampfire());
byId('btn-next-level').addEventListener('click', () => engine.advanceToNextLevel());
byId('btn-inv-hud').addEventListener('click', () => engine.toggleOverlay('inventory', false));
byId('btn-inv-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-inv-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-shop-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-shop-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-shop-reroll').addEventListener('click', () => engine.rerollShop());
byId('btn-settings-hud').addEventListener('click', () => engine.toggleOverlay('settings', false));
byId('btn-settings-close').addEventListener('click', () => {
  engine.setMode(titleScreen.classList.contains('hidden') ? 'playing' : 'title');
});
byId('btn-mute-hud').addEventListener('click', () => engine.toggleMute());
byId('btn-pause-hud').addEventListener('click', () => engine.setMode('paused'));
byId('btn-pause-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-pause-settings').addEventListener('click', () => engine.setMode('settings'));
byId('btn-pause-restart-level').addEventListener('click', () => engine.restartCurrentLevel());
byId('btn-pause-title').addEventListener('click', () => engine.setMode('title'));
byId('btn-respawn').addEventListener('click', () => engine.respawnAtCampfire());
byId('btn-gameover-title').addEventListener('click', () => engine.setMode('title'));
byId('btn-play-again').addEventListener('click', () => engine.startNewGame());
byId('btn-victory-title').addEventListener('click', () => engine.setMode('title'));

// Settings controls
byId<HTMLSelectElement>('sel-difficulty').addEventListener('change', (e) => {
  engine.updateSetting('difficulty', (e.target as HTMLSelectElement).value as DifficultyMode);
});
byId<HTMLInputElement>('chk-oil').addEventListener('change', (e) => {
  engine.updateSetting('lanternOilEnabled', (e.target as HTMLInputElement).checked);
});
byId<HTMLInputElement>('chk-weather').addEventListener('change', (e) => {
  engine.updateSetting('weatherEnabled', (e.target as HTMLInputElement).checked);
});
byId<HTMLInputElement>('chk-shake').addEventListener('change', (e) => {
  engine.updateSetting('reducedShake', (e.target as HTMLInputElement).checked);
});

document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    activeUpgradeTab = tab.dataset.tab as 'weapon' | 'armor' | 'skills';
    if (latestSnap && latestSnap.mode === 'upgrade') renderUpgradePanel(latestSnap);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-shop-tab]').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    activeShopTab = tab.dataset.shopTab as 'buy' | 'sell';
    if (latestSnap && latestSnap.mode === 'shop') renderShopPanel(latestSnap);
  });
});

engine.start();
