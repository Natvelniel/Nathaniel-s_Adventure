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
import { ELEMENT_META } from './game/elements';
import { GameEngine } from './game/engine';
import { HERO_CLASSES } from './game/heroes';
import {
  getArmorForgeCost,
  getSkillUpgradeCost,
  getWeaponForgeCost,
} from './game/progression';
import { SQUAD_MEMBERS } from './game/lore';
import type {
  ConsumableId,
  DialoguePayload,
  DialogueScriptLine,
  DifficultyMode,
  GameMode,
  LoreEntry,
  NpcId,
  SkillId,
  UISnapshot,
} from './game/types';
import {
  renderCodexPanel,
  renderForgePanel,
  renderHeroSelect,
  renderInventoryPanelV3,
  renderNpcPanel,
  renderPartyBar,
  renderQuestsPanel,
  renderShopPanelHost,
  renderWorldMapPanel,
} from './ui/panels';
import { renderPortraitSvg } from './ui/portraits';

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
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  });
}

const canvas = byId<HTMLCanvasElement>('game-canvas');
const hud = byId<HTMLElement>('hud');
const titleScreen = byId<HTMLElement>('title-screen');
const dangerVignette = byId<HTMLElement>('danger-vignette');
const btnContinue = byId<HTMLButtonElement>('btn-continue');
const toastArea = byId<HTMLElement>('toast-area');

const dialogs: Record<string, HTMLDialogElement> = {
  heroSelect: byId<HTMLDialogElement>('hero-modal'),
  upgrade: byId<HTMLDialogElement>('upgrade-modal'),
  inventory: byId<HTMLDialogElement>('inventory-modal'),
  forge: byId<HTMLDialogElement>('forge-modal'),
  shop: byId<HTMLDialogElement>('shop-modal'),
  map: byId<HTMLDialogElement>('map-modal'),
  codex: byId<HTMLDialogElement>('codex-modal'),
  quests: byId<HTMLDialogElement>('quests-modal'),
  npc: byId<HTMLDialogElement>('npc-modal'),
  settings: byId<HTMLDialogElement>('settings-modal'),
  pause: byId<HTMLDialogElement>('pause-modal'),
  gameover: byId<HTMLDialogElement>('gameover-modal'),
  victory: byId<HTMLDialogElement>('victory-modal'),
};

let activeUpgradeTab: 'weapon' | 'armor' | 'skills' = 'weapon';
let activeShopTab: 'buy' | 'sell' = 'buy';
let activeCodexTab: LoreEntry['category'] = 'kisah';
let latestSnap: UISnapshot | null = null;
let syncingDialogs = false;

// JRPG Dialogue Box Typewriter State
let dlgLines: DialogueScriptLine[] = [];
let dlgIndex = 0;
let dlgFullText = '';
let dlgCharPos = 0;
let dlgTimer = 0;
let dlgNpcId: NpcId | undefined;
let dlgTagText = '';

function syncDialogs(mode: GameMode): void {
  syncingDialogs = true;
  for (const [key, dlg] of Object.entries(dialogs)) {
    const shouldOpen = mode === key;
    if (shouldOpen && !dlg.open) dlg.showModal();
    else if (!shouldOpen && dlg.open) dlg.close();
  }
  syncingDialogs = false;
}

for (const [key, dlg] of Object.entries(dialogs)) {
  dlg.addEventListener('close', () => {
    dlg.returnValue = '';
    if (syncingDialogs) return;
    if (['upgrade', 'inventory', 'forge', 'shop', 'map', 'codex', 'quests', 'npc', 'pause'].includes(key)) {
      engine.setMode('playing');
    } else if (key === 'heroSelect' || key === 'settings') {
      engine.setMode(titleScreen.classList.contains('hidden') ? 'playing' : 'title');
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

function renderActiveDialogueLine(): void {
  const line = dlgLines[dlgIndex];
  if (!line) return;
  byId('dlg-portrait').innerHTML = renderPortraitSvg(line.speaker, line.mood, 76);
  byId('dlg-speaker').textContent = line.name;
  byId('dlg-role').textContent = line.role;
  byId('dlg-tag').textContent = dlgTagText;
  dlgFullText = line.text;
  dlgCharPos = 0;
  byId('dlg-text').textContent = '';
  const isLast = dlgIndex >= dlgLines.length - 1;
  byId('btn-dlg-next').textContent = isLast ? 'Selesai (F)' : `Lanjut (${dlgIndex + 1}/${dlgLines.length}) →`;

  window.clearInterval(dlgTimer);
  dlgTimer = window.setInterval(() => {
    dlgCharPos = Math.min(dlgFullText.length, dlgCharPos + 2);
    byId('dlg-text').textContent = dlgFullText.slice(0, dlgCharPos);
    if (dlgCharPos >= dlgFullText.length) {
      window.clearInterval(dlgTimer);
      dlgTimer = 0;
    }
  }, 18);
}

function advanceDialogue(): void {
  if (dlgCharPos < dlgFullText.length) {
    window.clearInterval(dlgTimer);
    dlgTimer = 0;
    dlgCharPos = dlgFullText.length;
    byId('dlg-text').textContent = dlgFullText;
    return;
  }
  if (dlgIndex < dlgLines.length - 1) {
    dlgIndex += 1;
    renderActiveDialogueLine();
  } else {
    byId('jrpg-dialogue').classList.add('hidden');
    engine.closeDialog();
  }
}

function showDialog(payload: DialoguePayload): void {
  dlgTagText = payload.tag;
  dlgNpcId = payload.npcId;
  dlgLines = payload.lines?.length
    ? payload.lines
    : [
        {
          speaker: payload.speaker ?? 'narrator',
          name: payload.speakerName ?? payload.title,
          role: payload.speakerRole ?? payload.tag,
          mood: payload.mood ?? 'calm',
          text: payload.body,
        },
      ];
  dlgIndex = 0;

  const symbolsEl = byId('dlg-symbols');
  if (payload.symbols?.length) {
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

  const npcActBtn = byId<HTMLButtonElement>('btn-dlg-npc-act');
  if (payload.npcId && payload.actionLabel) {
    npcActBtn.classList.remove('hidden');
    npcActBtn.textContent = payload.actionLabel;
  } else {
    npcActBtn.classList.add('hidden');
  }

  byId('jrpg-dialogue').classList.remove('hidden');
  renderActiveDialogueLine();
}

function renderUpgradePanel(snap: UISnapshot): void {
  const prog = snap.progression;
  const stats = snap.derivedStats;
  byId('upg-gold').textContent = String(prog.gold);
  byId('upg-shards').textContent = String(prog.shards);
  byId('upg-essence').textContent = String(prog.essence);
  byId('btn-heal-campfire').classList.toggle('hidden', !snap.atCampfire);
  byId('btn-next-level').classList.toggle('hidden', !snap.canAdvanceLevel);

  byId('upgrade-stats-strip').innerHTML = `
    <div class="stat-box"><span>Damage</span><strong>${stats.damage}</strong></div>
    <div class="stat-box"><span>Max HP</span><strong>${stats.maxHp}</strong></div>
    <div class="stat-box"><span>Defense</span><strong>${stats.defense}</strong></div>
    <div class="stat-box"><span>Critical</span><strong>${Math.round(stats.critChance * 100)}%</strong></div>
    <div class="stat-box"><span>Lifesteal</span><strong>${Math.round(stats.lifesteal * 100)}%</strong></div>
    <div class="stat-box"><span>Elemen</span><strong>${ELEMENT_META[stats.primaryElement].glyph} ${ELEMENT_META[stats.primaryElement].name}</strong></div>
  `;

  const body = byId('upgrade-body');
  if (activeUpgradeTab === 'weapon') {
    const curWeapon = WEAPON_TIERS[prog.weaponTier];
    const forgeCost = getWeaponForgeCost(prog.weaponTier, prog.weaponForge);
    const forgeMaxed = prog.weaponForge >= MAX_FORGE_LEVEL;
    body.innerHTML =
      `<div class="upg-item current-tier"><div><div class="upg-item-head"><span class="upg-item-title">Tempa ${curWeapon.name}</span><span class="upg-tier-tag">+${prog.weaponForge}/${MAX_FORGE_LEVEL}</span></div><p class="upg-item-desc">+${4 + curWeapon.tier * 2} DMG/level.</p></div><div class="upg-cost-row"><span>${forgeMaxed ? 'Maksimal' : `◆ ${forgeCost} Shards`}</span><button type="button" class="btn primary tiny-btn" data-act="weaponForge" ${forgeMaxed || prog.shards < forgeCost ? 'disabled' : ''}>${forgeMaxed ? 'MAX' : 'Tempa'}</button></div></div>` +
      WEAPON_TIERS.map((w) => {
        const owned = w.tier <= prog.weaponTier;
        const isNext = w.tier === prog.weaponTier + 1;
        const canBuy = isNext && prog.shards >= w.shardCost && prog.essence >= w.essenceCost;
        return `<div class="upg-item ${owned ? 'equipped' : ''}"><div><div class="upg-item-head"><span class="upg-item-title">${w.name}</span><span class="upg-tier-tag">T${w.tier + 1}</span></div><p class="upg-item-desc">DMG ${w.damage} · CRIT ${Math.round(w.critChance * 100)}%</p></div><div class="upg-cost-row"><span>${owned ? 'Aktif' : `◆ ${w.shardCost}${w.essenceCost ? ` · ✦ ${w.essenceCost}` : ''}`}</span><button type="button" class="btn ${isNext ? 'primary' : 'secondary'} tiny-btn" data-act="weaponTier" ${!canBuy ? 'disabled' : ''}>${owned ? 'Milik' : isNext ? 'Buat' : 'Terkunci'}</button></div></div>`;
      }).join('');
  } else if (activeUpgradeTab === 'armor') {
    const curArmor = ARMOR_TIERS[prog.armorTier];
    const forgeCost = getArmorForgeCost(prog.armorTier, prog.armorForge);
    const forgeMaxed = prog.armorForge >= MAX_FORGE_LEVEL;
    body.innerHTML =
      `<div class="upg-item current-tier"><div><div class="upg-item-head"><span class="upg-item-title">Kuatkan ${curArmor.name}</span><span class="upg-tier-tag">+${prog.armorForge}/${MAX_FORGE_LEVEL}</span></div><p class="upg-item-desc">+12 HP/level.</p></div><div class="upg-cost-row"><span>${forgeMaxed ? 'Maksimal' : `◆ ${forgeCost} Shards`}</span><button type="button" class="btn primary tiny-btn" data-act="armorForge" ${forgeMaxed || prog.shards < forgeCost ? 'disabled' : ''}>${forgeMaxed ? 'MAX' : 'Kuatkan'}</button></div></div>` +
      ARMOR_TIERS.map((a) => {
        const owned = a.tier <= prog.armorTier;
        const isNext = a.tier === prog.armorTier + 1;
        const canBuy = isNext && prog.shards >= a.shardCost && prog.essence >= a.essenceCost;
        return `<div class="upg-item ${owned ? 'equipped' : ''}"><div><div class="upg-item-head"><span class="upg-item-title">${a.name}</span><span class="upg-tier-tag">T${a.tier + 1}</span></div><p class="upg-item-desc">+${a.maxHpBonus} HP · DEF ${a.defense}</p></div><div class="upg-cost-row"><span>${owned ? 'Aktif' : `◆ ${a.shardCost}${a.essenceCost ? ` · ✦ ${a.essenceCost}` : ''}`}</span><button type="button" class="btn ${isNext ? 'primary' : 'secondary'} tiny-btn" data-act="armorTier" ${!canBuy ? 'disabled' : ''}>${owned ? 'Milik' : isNext ? 'Buat' : 'Terkunci'}</button></div></div>`;
      }).join('');
  } else {
    body.innerHTML = SKILL_CONFIGS.map((sk) => {
      const curLv = prog.skills[sk.id] ?? 0;
      const maxed = curLv >= sk.maxLevel;
      const cost = getSkillUpgradeCost(sk.id, curLv);
      return `<div class="upg-item ${maxed ? 'maxed' : ''}"><div><div class="upg-item-head"><span class="upg-item-title">${sk.name}</span><span class="upg-tier-tag">Lv ${curLv}/${sk.maxLevel}</span></div><p class="upg-item-desc">${sk.desc}</p></div><div class="upg-cost-row"><span>${maxed ? 'MAX' : `◆ ${cost} Shards`}</span><button type="button" class="btn primary tiny-btn" data-act="skill" data-skill="${sk.id}" ${maxed || prog.shards < cost ? 'disabled' : ''}>${maxed ? 'MAX' : 'Naik'}</button></div></div>`;
    }).join('');
  }
  body.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((btn) =>
    btn.addEventListener('click', () =>
      engine.performUpgradeAction(btn.dataset.act as 'weaponTier' | 'weaponForge' | 'armorTier' | 'armorForge' | 'skill', btn.dataset.skill as SkillId | undefined)
    )
  );
}

function renderConsumables(snap: UISnapshot): void {
  const order: ConsumableId[] = ['potion', 'elixir_atk', 'lantern_oil', 'antidote', 'smoke_bomb'];
  const el = byId('consumable-bar');
  el.innerHTML = order
    .map((id, idx) => {
      const m = CONSUMABLE_META[id];
      const qty = snap.consumables[id] ?? 0;
      return `<button type="button" class="cons-slot ${qty <= 0 ? 'empty' : ''}" data-cons="${id}" aria-label="${m.name} (${qty})"><span class="cons-qty">${qty}</span><span class="cons-icon" style="color:${m.color}">${m.icon}</span><span class="cons-key">${idx + 1}</span></button>`;
    })
    .join('');
  el.querySelectorAll<HTMLButtonElement>('[data-cons]').forEach((b) =>
    b.addEventListener('click', () => engine.useConsumable(b.dataset.cons as ConsumableId))
  );
}

function updateUI(snap: UISnapshot): void {
  latestSnap = snap;
  titleScreen.classList.toggle('hidden', snap.mode !== 'title');
  hud.classList.toggle('hidden', snap.mode === 'title' || snap.mode === 'heroSelect' || snap.mode === 'victory');
  if (snap.mode !== 'dialog') {
    byId('jrpg-dialogue').classList.add('hidden');
  }
  syncDialogs(snap.mode);

  btnContinue.classList.toggle('hidden', !engine.hasSavedGame());
  dangerVignette.classList.toggle('pulse', snap.lowHp);

  const member = SQUAD_MEMBERS[snap.heroClass];
  byId('hud-hero-label').textContent = `${member.name.toUpperCase()} · ${HERO_CLASSES[snap.heroClass].name.toUpperCase()}`;
  byId('hud-level-badge').textContent = snap.inDungeon ? snap.dungeonLabel : snap.levelName;
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const hpFill = byId('hud-hp-fill');
  const hpGhost = byId('hud-hp-ghost');
  hpFill.style.transition = hpPct >= 99.5 ? 'none' : '';
  hpFill.style.width = `${hpPct}%`;
  hpGhost.style.width = `${hpPct}%`;
  byId('hud-hp-text').textContent = `${snap.hp} / ${snap.maxHp}`;
  byId('hud-stamina-fill').style.width = `${(snap.stamina / Math.max(1, snap.maxStamina)) * 100}%`;
  byId('hud-oil-fill').style.width = `${snap.lanternOil}%`;
  byId('hud-oil-text').textContent = `${snap.lanternOil}%`;
  byId('hud-res-fill').style.width = `${snap.resonance}%`;
  byId('btn-ultimate').classList.toggle('ready', snap.resonance >= 100);
  byId('lbl-g').textContent = snap.resonance >= 100 ? 'SIAP!' : `${snap.resonance}%`;
  byId('btn-formation').textContent =
    snap.formation === 'aggressive'
      ? '⚔ Agresif'
      : snap.formation === 'defensive'
        ? '⛨ Defensif'
        : '◎ Fokus Bos';

  byId('hud-gold').textContent = String(snap.gold);
  byId('hud-shards').textContent = String(snap.shards);
  byId('hud-essence').textContent = String(snap.essence);
  byId('hud-keys').textContent = String(snap.keys);
  byId('hud-weapon-name').textContent = snap.weaponName.split(' ')[0];
  byId('lbl-q').textContent = snap.heroSkillNames.q.split(' ')[0];
  byId('lbl-e').textContent = snap.heroSkillNames.e.split(' ')[0];
  byId('lbl-r').textContent = snap.heroSkillNames.r.split(' ')[0];
  byId('hud-objective-text').textContent = snap.objective;
  byId('mute-icon').textContent = snap.muted ? '✕' : '♪';

  byId('hud-synergy-chips').innerHTML = snap.derivedStats.synergy.activeTraits
    .map((t) => `<span class="effect-pill" style="border-color:${ELEMENT_META[t.element].color};color:${ELEMENT_META[t.element].color}">${ELEMENT_META[t.element].glyph} ${t.name}</span>`)
    .join('');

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
    const bossPct = Math.max(0, (snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100);
    byId('boss-hp-fill').style.width = `${bossPct}%`;
    byId('boss-hp-ghost').style.width = `${bossPct}%`;
    const shieldRow = byId('boss-shield-row');
    if (snap.bossShield) {
      const sm = ELEMENT_META[snap.bossShield.element];
      const wm = snap.bossWeakness ? ELEMENT_META[snap.bossWeakness] : null;
      shieldRow.classList.remove('hidden');
      shieldRow.innerHTML = `<span style="color:${sm.color}">${sm.glyph} Perisai ${sm.name}: ${snap.bossShield.hits}/${snap.bossShield.maxHits}</span>${wm ? ` · <span style="color:${wm.color}">Lemah: ${wm.glyph} ${wm.name}</span>` : ''}`;
    } else {
      shieldRow.classList.add('hidden');
    }
    const hintEl = byId('boss-hint');
    hintEl.textContent = snap.bossHint;
    hintEl.classList.toggle('hidden', !snap.bossHint);
  }

  const introWrap = byId('boss-intro-banner');
  if (snap.bossIntro && snap.mode === 'playing') {
    introWrap.classList.remove('hidden');
    byId('boss-intro-name').textContent = snap.bossIntro.name;
    byId('boss-intro-name').style.color = snap.bossIntro.color;
    byId('boss-intro-sub').textContent = snap.bossIntro.subtitle;
    byId('boss-intro-lore').textContent = snap.bossIntro.lore;
  } else {
    introWrap.classList.add('hidden');
  }

  const promptEl = byId('interact-prompt');
  if (snap.mode === 'playing' && snap.interactPrompt) {
    byId('interact-text').textContent = snap.interactPrompt;
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }

  renderConsumables(snap);
  renderPartyBar(engine, snap);

  if (snap.mode === 'heroSelect') renderHeroSelect(engine, snap.heroClass);
  if (snap.mode === 'upgrade') renderUpgradePanel(snap);
  if (snap.mode === 'inventory') renderInventoryPanelV3(engine, snap);
  if (snap.mode === 'forge') renderForgePanel(engine, snap);
  if (snap.mode === 'shop') renderShopPanelHost(engine, snap, activeShopTab, RARITY_META);
  if (snap.mode === 'map') renderWorldMapPanel(engine, snap);
  if (snap.mode === 'codex') renderCodexPanel(snap, activeCodexTab);
  if (snap.mode === 'quests') renderQuestsPanel(engine, snap);
  if (snap.mode === 'npc') renderNpcPanel(engine, snap);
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
      <div class="victory-stat"><strong>${snap.runStats.enemiesDefeated}</strong><span>Monster</span></div>
      <div class="victory-stat"><strong>${snap.runStats.triadsTriggered}</strong><span>Triad Combo</span></div>
      <div class="victory-stat"><strong>${snap.runStats.dungeonsCleared}</strong><span>Dungeon</span></div>
      <div class="victory-stat"><strong>${snap.runStats.chestsOpened}</strong><span>Peti</span></div>
      <div class="victory-stat"><strong>${snap.runStats.parriesLanded}</strong><span>Parry</span></div>
      <div class="victory-stat"><strong>${mins}m ${secs}d</strong><span>Waktu</span></div>
    `;
  }
}

const engine = new GameEngine(canvas, { onSnapshot: updateUI, onToast: showToast, onDialog: showDialog });

// Wire buttons
byId('btn-start').addEventListener('click', () => engine.openHeroSelectForNewGame());
btnContinue.addEventListener('click', () => engine.continueGame());
byId('btn-title-settings').addEventListener('click', () => engine.setMode('settings'));
byId('btn-hero-close').addEventListener('click', () => engine.setMode(titleScreen.classList.contains('hidden') ? 'playing' : 'title'));
byId('btn-dlg-next').addEventListener('click', () => advanceDialogue());
byId('btn-dlg-npc-act').addEventListener('click', () => {
  byId('jrpg-dialogue').classList.add('hidden');
  if (dlgNpcId) engine.openNpcAction(dlgNpcId);
});
byId('jrpg-dialogue').addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button')) return;
  advanceDialogue();
});
window.addEventListener('kiki:advance-dialog', () => advanceDialogue());
byId('btn-codex-hud').addEventListener('click', () => engine.toggleOverlay('codex'));
byId('btn-codex-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-codex-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-formation').addEventListener('click', () => engine.toggleFormation());
byId('btn-ultimate').addEventListener('click', () => engine.triggerFourLightUltimate());
byId('btn-map-hud').addEventListener('click', () => engine.toggleOverlay('map'));
byId('btn-map-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-map-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-quests-hud').addEventListener('click', () => engine.toggleOverlay('quests'));
byId('btn-quests-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-quests-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-inv-hud').addEventListener('click', () => engine.toggleOverlay('inventory'));
byId('btn-inv-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-inv-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-inv-open-hero').addEventListener('click', () => engine.setMode('heroSelect'));
byId('btn-forge-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-forge-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-forge-upgrade').addEventListener('click', () => engine.toggleOverlay('upgrade', true));
byId('btn-upgrade-hud').addEventListener('click', () => engine.toggleOverlay('upgrade', false));
byId('btn-upgrade-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-resume-play').addEventListener('click', () => engine.setMode('playing'));
byId('btn-heal-campfire').addEventListener('click', () => engine.healAtCampfire());
byId('btn-next-level').addEventListener('click', () => engine.advanceToNextLevel());
byId('btn-shop-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-shop-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-shop-reroll').addEventListener('click', () => engine.rerollShop());
byId('btn-npc-close').addEventListener('click', () => engine.setMode('playing'));
byId('btn-settings-hud').addEventListener('click', () => engine.toggleOverlay('settings'));
byId('btn-settings-close').addEventListener('click', () => engine.setMode(titleScreen.classList.contains('hidden') ? 'playing' : 'title'));
byId('btn-mute-hud').addEventListener('click', () => engine.toggleMute());
byId('btn-pause-hud').addEventListener('click', () => engine.setMode('paused'));
byId('btn-pause-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-pause-map').addEventListener('click', () => engine.setMode('map'));
byId('btn-pause-settings').addEventListener('click', () => engine.setMode('settings'));
byId('btn-pause-restart-level').addEventListener('click', () => engine.restartCurrentLevel());
byId('btn-pause-title').addEventListener('click', () => engine.setMode('title'));
byId('btn-respawn').addEventListener('click', () => engine.respawnAtCampfire());
byId('btn-gameover-title').addEventListener('click', () => engine.setMode('title'));
byId('btn-play-again').addEventListener('click', () => engine.openHeroSelectForNewGame());
byId('btn-victory-title').addEventListener('click', () => engine.setMode('title'));

byId<HTMLSelectElement>('sel-difficulty').addEventListener('change', (e) => engine.updateSetting('difficulty', (e.target as HTMLSelectElement).value as DifficultyMode));
byId<HTMLInputElement>('chk-oil').addEventListener('change', (e) => engine.updateSetting('lanternOilEnabled', (e.target as HTMLInputElement).checked));
byId<HTMLInputElement>('chk-weather').addEventListener('change', (e) => engine.updateSetting('weatherEnabled', (e.target as HTMLInputElement).checked));
byId<HTMLInputElement>('chk-shake').addEventListener('change', (e) => engine.updateSetting('reducedShake', (e.target as HTMLInputElement).checked));

document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach((t) => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    activeUpgradeTab = tab.dataset.tab as 'weapon' | 'armor' | 'skills';
    if (latestSnap?.mode === 'upgrade') renderUpgradePanel(latestSnap);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-shop-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-shop-tab]').forEach((t) => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    activeShopTab = tab.dataset.shopTab as 'buy' | 'sell';
    if (latestSnap?.mode === 'shop') renderShopPanelHost(engine, latestSnap, activeShopTab, RARITY_META);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-codex-tab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('[data-codex-tab]').forEach((t) => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    activeCodexTab = tab.dataset.codexTab as LoreEntry['category'];
    if (latestSnap?.mode === 'codex') renderCodexPanel(latestSnap, activeCodexTab);
  });
});

engine.start();
