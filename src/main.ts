import {
  ARMOR_TIERS,
  MAX_FORGE_LEVEL,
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
import type { DialogPayload, SkillId, UISnapshot } from './game/types';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const canvas = byId<HTMLCanvasElement>('game-canvas');
const hud = byId<HTMLElement>('hud');
const titleScreen = byId<HTMLElement>('title-screen');
const dialogModal = byId<HTMLElement>('dialog-modal');
const upgradeModal = byId<HTMLElement>('upgrade-modal');
const pauseModal = byId<HTMLElement>('pause-modal');
const gameoverModal = byId<HTMLElement>('gameover-modal');
const victoryModal = byId<HTMLElement>('victory-modal');
const dangerVignette = byId<HTMLElement>('danger-vignette');

const btnContinue = byId<HTMLButtonElement>('btn-continue');
const toastArea = byId<HTMLElement>('toast-area');

let activeUpgradeTab: 'weapon' | 'armor' | 'skills' = 'weapon';
let latestSnap: UISnapshot | null = null;

function showToast(text: string, tone: 'normal' | 'good' | 'warn' = 'normal'): void {
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.textContent = text;
  toastArea.appendChild(el);
  setTimeout(() => el.remove(), 3200);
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
  dialogModal.classList.remove('hidden');
}

function renderUpgradePanel(snap: UISnapshot): void {
  const prog = snap.progression;
  const stats = snap.derivedStats;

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
    <div class="stat-box"><span>Tahan Racun</span><strong>${Math.round(stats.poisonResist * 100)}%</strong></div>
  `;

  const body = byId('upgrade-body');
  if (activeUpgradeTab === 'weapon') {
    const curWeapon = WEAPON_TIERS[prog.weaponTier];
    const forgeCost = getWeaponForgeCost(prog.weaponTier, prog.weaponForge);
    const forgeMaxed = prog.weaponForge >= MAX_FORGE_LEVEL;

    const forgeCard = `
      <div class="upg-item current-tier">
        <div>
          <div class="upg-item-head">
            <span class="upg-item-title">Tempa ${curWeapon.name}</span>
            <span class="upg-tier-tag">+${prog.weaponForge} / +${MAX_FORGE_LEVEL}</span>
          </div>
          <p class="upg-item-desc">Naikkan ketajaman &amp; kecepatan ayunan senjata aktif (+${4 + curWeapon.tier * 2} Damage/level).</p>
        </div>
        <div class="upg-cost-row">
          <span>${forgeMaxed ? 'Maksimal' : `<span class="cost-badge">◆ ${forgeCost} Shards</span>`}</span>
          <button class="btn primary" data-act="weaponForge" ${forgeMaxed || prog.shards < forgeCost ? 'disabled' : ''}>
            ${forgeMaxed ? 'MAX' : 'Tempa'}
          </button>
        </div>
      </div>
    `;

    const tierCards = WEAPON_TIERS.map((w) => {
      const owned = w.tier <= prog.weaponTier;
      const isNext = w.tier === prog.weaponTier + 1;
      const canBuy = isNext && prog.shards >= w.shardCost && prog.essence >= w.essenceCost;
      return `
        <div class="upg-item ${owned ? 'equipped' : ''}">
          <div>
            <div class="upg-item-head">
              <span class="upg-item-title">${w.name}</span>
              <span class="upg-tier-tag">Tier ${w.tier + 1}</span>
            </div>
            <p class="upg-item-desc">${w.desc}<br/><strong>DMG ${w.damage} · CRIT ${Math.round(w.critChance * 100)}%</strong></p>
          </div>
          <div class="upg-cost-row">
            <span>
              ${owned ? 'Dimiliki' : `<span class="cost-badge">◆ ${w.shardCost}</span>${w.essenceCost > 0 ? `<span class="cost-badge essence-cost">✦ ${w.essenceCost}</span>` : ''}`}
            </span>
            <button class="btn ${isNext ? 'primary' : 'secondary'}" data-act="weaponTier" ${!canBuy ? 'disabled' : ''}>
              ${owned ? 'Aktif' : isNext ? 'Buat' : 'Terkunci'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    body.innerHTML = forgeCard + tierCards;
  } else if (activeUpgradeTab === 'armor') {
    const curArmor = ARMOR_TIERS[prog.armorTier];
    const forgeCost = getArmorForgeCost(prog.armorTier, prog.armorForge);
    const forgeMaxed = prog.armorForge >= MAX_FORGE_LEVEL;

    const forgeCard = `
      <div class="upg-item current-tier">
        <div>
          <div class="upg-item-head">
            <span class="upg-item-title">Kuatkan ${curArmor.name}</span>
            <span class="upg-tier-tag">+${prog.armorForge} / +${MAX_FORGE_LEVEL}</span>
          </div>
          <p class="upg-item-desc">Tambah +12 Max HP &amp; daya tahan zirah setiap tingkat penguatan.</p>
        </div>
        <div class="upg-cost-row">
          <span>${forgeMaxed ? 'Maksimal' : `<span class="cost-badge">◆ ${forgeCost} Shards</span>`}</span>
          <button class="btn primary" data-act="armorForge" ${forgeMaxed || prog.shards < forgeCost ? 'disabled' : ''}>
            ${forgeMaxed ? 'MAX' : 'Kuatkan'}
          </button>
        </div>
      </div>
    `;

    const tierCards = ARMOR_TIERS.map((a) => {
      const owned = a.tier <= prog.armorTier;
      const isNext = a.tier === prog.armorTier + 1;
      const canBuy = isNext && prog.shards >= a.shardCost && prog.essence >= a.essenceCost;
      return `
        <div class="upg-item ${owned ? 'equipped' : ''}">
          <div>
            <div class="upg-item-head">
              <span class="upg-item-title">${a.name}</span>
              <span class="upg-tier-tag">Tier ${a.tier + 1}</span>
            </div>
            <p class="upg-item-desc">${a.desc}<br/><strong>+${a.maxHpBonus} HP · DEF ${a.defense} · Racun -${Math.round(a.poisonResist * 100)}%</strong></p>
          </div>
          <div class="upg-cost-row">
            <span>
              ${owned ? 'Dimiliki' : `<span class="cost-badge">◆ ${a.shardCost}</span>${a.essenceCost > 0 ? `<span class="cost-badge essence-cost">✦ ${a.essenceCost}</span>` : ''}`}
            </span>
            <button class="btn ${isNext ? 'primary' : 'secondary'}" data-act="armorTier" ${!canBuy ? 'disabled' : ''}>
              ${owned ? 'Aktif' : isNext ? 'Buat' : 'Terkunci'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    body.innerHTML = forgeCard + tierCards;
  } else {
    body.innerHTML = SKILL_CONFIGS.map((sk) => {
      const curLv = prog.skills[sk.id] ?? 0;
      const maxed = curLv >= sk.maxLevel;
      const cost = getSkillUpgradeCost(sk.id, curLv);
      const canBuy = !maxed && prog.shards >= cost;
      return `
        <div class="upg-item ${maxed ? 'maxed' : ''}">
          <div>
            <div class="upg-item-head">
              <span class="upg-item-title">${sk.hotkey ? `[${sk.hotkey}] ` : ''}${sk.name}</span>
              <span class="upg-tier-tag">Lv ${curLv}/${sk.maxLevel}</span>
            </div>
            <p class="upg-item-desc">${sk.desc}</p>
          </div>
          <div class="upg-cost-row">
            <span>${maxed ? 'Maksimal' : `<span class="cost-badge">◆ ${cost} Shards</span>`}</span>
            <button class="btn primary" data-act="skill" data-skill="${sk.id}" ${!canBuy ? 'disabled' : ''}>
              ${maxed ? 'MAX' : 'Tingkatkan'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  body.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act as 'weaponTier' | 'weaponForge' | 'armorTier' | 'armorForge' | 'skill';
      const skillId = btn.dataset.skill as SkillId | undefined;
      engine.performUpgradeAction(act, skillId);
    });
  });
}

function updateUI(snap: UISnapshot): void {
  latestSnap = snap;

  // Toggle screens
  titleScreen.classList.toggle('hidden', snap.mode !== 'title');
  hud.classList.toggle('hidden', snap.mode === 'title' || snap.mode === 'victory');
  upgradeModal.classList.toggle('hidden', snap.mode !== 'upgrade');
  pauseModal.classList.toggle('hidden', snap.mode !== 'paused');
  gameoverModal.classList.toggle('hidden', snap.mode !== 'gameover');
  victoryModal.classList.toggle('hidden', snap.mode !== 'victory');
  if (snap.mode !== 'dialog') dialogModal.classList.add('hidden');

  btnContinue.classList.toggle('hidden', !engine.hasSavedGame());

  // Low HP danger vignette
  dangerVignette.classList.toggle('pulse', snap.lowHp);

  // HUD stats
  byId('hud-level-badge').textContent = `Level ${snap.levelIndex + 1} · ${snap.levelName}`;
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const hpFill = byId('hud-hp-fill');
  if (hpPct >= 99.5) hpFill.style.transition = 'none';
  else hpFill.style.transition = '';
  hpFill.style.width = `${hpPct}%`;
  byId('hud-hp-text').textContent = `${snap.hp} / ${snap.maxHp}`;
  byId('hud-dash-fill').style.width = `${snap.dashReadyRatio * 100}%`;
  byId('hud-potions').textContent = String(snap.potions);
  byId('hud-shards').textContent = String(snap.shards);
  byId('hud-essence').textContent = String(snap.essence);
  const shortWeapon = snap.weaponName.split(' ')[0];
  byId('hud-weapon-name').textContent = shortWeapon;
  byId('hud-objective-text').textContent = snap.objective;
  byId('mute-icon').textContent = snap.muted ? '✕' : '♪';

  // Cooldown overlays
  byId('cd-dash').style.height = `${(1 - snap.dashReadyRatio) * 100}%`;
  byId('cd-q').style.height = `${(snap.cooldowns.q / Math.max(0.1, snap.cooldowns.qMax)) * 100}%`;
  byId('cd-e').style.height = `${(snap.cooldowns.e / Math.max(0.1, snap.cooldowns.eMax)) * 100}%`;
  byId('cd-r').style.height = `${(snap.cooldowns.r / Math.max(0.1, snap.cooldowns.rMax)) * 100}%`;

  // Boss bar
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

  // Interact prompt
  const promptEl = byId('interact-prompt');
  if (snap.mode === 'playing' && snap.interactPrompt) {
    byId('interact-text').textContent = snap.interactPrompt;
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }

  // Upgrade panel refresh
  if (snap.mode === 'upgrade') {
    renderUpgradePanel(snap);
  }

  // Victory summary
  if (snap.mode === 'victory') {
    const mins = Math.floor(snap.runStats.elapsedSeconds / 60);
    const secs = Math.floor(snap.runStats.elapsedSeconds % 60);
    byId('victory-stats').innerHTML = `
      <div class="victory-stat"><strong>${snap.runStats.enemiesDefeated}</strong><span>Monster Dikalahkan</span></div>
      <div class="victory-stat"><strong>${snap.runStats.bossesDefeated}</strong><span>Bos Ditebas</span></div>
      <div class="victory-stat"><strong>${mins}m ${secs}d</strong><span>Waktu Pelarian</span></div>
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
byId('btn-dialog-close').addEventListener('click', () => engine.closeDialog());
byId('btn-upgrade-hud').addEventListener('click', () => engine.openUpgrade(false));
byId('btn-upgrade-close').addEventListener('click', () => engine.openUpgrade(false));
byId('btn-resume-play').addEventListener('click', () => engine.openUpgrade(false));
byId('btn-heal-campfire').addEventListener('click', () => engine.healAtCampfire());
byId('btn-next-level').addEventListener('click', () => engine.advanceToNextLevel());
byId('btn-mute-hud').addEventListener('click', () => engine.toggleMute());
byId('btn-pause-hud').addEventListener('click', () => engine.setMode('paused'));
byId('btn-pause-resume').addEventListener('click', () => engine.setMode('playing'));
byId('btn-pause-restart-level').addEventListener('click', () => engine.restartCurrentLevel());
byId('btn-pause-title').addEventListener('click', () => engine.setMode('title'));
byId('btn-respawn').addEventListener('click', () => engine.respawnAtCampfire());
byId('btn-gameover-title').addEventListener('click', () => engine.setMode('title'));
byId('btn-play-again').addEventListener('click', () => engine.startNewGame());
byId('btn-victory-title').addEventListener('click', () => engine.setMode('title'));

document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    activeUpgradeTab = tab.dataset.tab as 'weapon' | 'armor' | 'skills';
    if (latestSnap && latestSnap.mode === 'upgrade') {
      renderUpgradePanel(latestSnap);
    }
  });
});

engine.start();
