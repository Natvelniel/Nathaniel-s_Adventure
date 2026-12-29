import { RARITY_META } from '../game/config';
import { ELEMENT_LIST, ELEMENT_META } from '../game/elements';
import type { GameEngine } from '../game/engine';
import { HERO_CLASSES, HERO_LIST } from '../game/heroes';
import { LORE_ENTRIES, SQUAD_MEMBERS } from '../game/lore';
import { NPCS } from '../game/npcs';
import { previewEquipDelta } from '../game/progression';
import { SQUAD_ORDER } from '../game/squad';
import { WORLD_NODES } from '../game/world';
import type { DungeonId, ElementKind, EquipmentSlot, HeroClassId, LoreEntry, UISnapshot, WorldZoneId } from '../game/types';
import { renderPortraitSvg } from './portraits';

const byId = (id: string) => document.getElementById(id)!;

export function renderPartyBar(engine: GameEngine, snap: UISnapshot): void {
  const el = document.getElementById('party-bar');
  if (!el) return;
  el.innerHTML = SQUAD_ORDER.map((heroId, idx) => {
    const h = HERO_CLASSES[heroId];
    const m = SQUAD_MEMBERS[heroId];
    const em = ELEMENT_META[h.defaultElement];
    const isActive = snap.heroClass === heroId;
    const cd = snap.cooldownsByHero[heroId];
    const readyCount = (cd.q <= 0.05 ? 1 : 0) + (cd.e <= 0.05 ? 1 : 0) + (cd.r <= 0.05 ? 1 : 0);
    const swPct = !isActive && snap.switchCooldown > 0 ? Math.min(100, (snap.switchCooldown / 2.6) * 100) : 0;
    return `<button type="button" class="party-slot ${isActive ? 'active' : ''} ${!isActive && snap.enhancedTagReady ? 'enhanced' : ''}" data-switch-hero="${heroId}" style="--hero-col:${h.trimColor}" aria-label="Switch ke ${m.name} (${h.name}, F${idx + 1})">
      <div class="party-cd" style="height:${swPct}%"></div>
      <div class="party-portrait">${renderPortraitSvg(heroId, isActive ? 'urgent' : 'calm', 34)}</div>
      <div class="party-meta">
        <span class="party-name">${m.name}</span>
        <span class="party-sub" style="color:${em.color}">${em.glyph} ${h.name}</span>
      </div>
      <div class="party-pips" aria-hidden="true">
        <span class="${cd.q <= 0.05 ? 'on' : ''}"></span>
        <span class="${cd.e <= 0.05 ? 'on' : ''}"></span>
        <span class="${cd.r <= 0.05 ? 'on' : ''}"></span>
      </div>
      <kbd class="party-key">F${idx + 1}</kbd>
      ${isActive ? '<span class="party-live" title="Aktif">●</span>' : readyCount === 3 ? '' : ''}
    </button>`;
  }).join('');

  el.querySelectorAll<HTMLButtonElement>('[data-switch-hero]').forEach((b) =>
    b.addEventListener('click', () => engine.switchHero(b.dataset.switchHero as HeroClassId))
  );
}

export function renderCodexPanel(snap: UISnapshot, activeCat: LoreEntry['category']): void {
  const el = document.getElementById('codex-body');
  if (!el) return;
  const unlocked = new Set(snap.world.unlockedLoreIds ?? []);
  const entries = LORE_ENTRIES.filter((e) => e.category === activeCat);
  const countEl = document.getElementById('codex-count');
  if (countEl) countEl.textContent = `${unlocked.size} / ${LORE_ENTRIES.length} Terbuka`;

  el.innerHTML = entries
    .map((e) => {
      const open = unlocked.has(e.id);
      return `<div class="upg-item ${open ? 'codex-unlocked' : 'codex-locked'}" style="border-color:${open ? `${e.accent}88` : 'rgba(255,255,255,0.12)'}">
        <div>
          <div class="upg-item-head">
            <span class="upg-item-title" style="color:${open ? e.accent : '#8d9b93'}">${open ? e.title : 'Arsip Belum Ditemukan'}</span>
            <span class="upg-tier-tag">${open ? e.subtitle : 'Prasasti Terkunci'}</span>
          </div>
          <p class="upg-item-desc" style="white-space:pre-line">${open ? e.body : 'Jelajahi Desa Kiki & wilayah hutan untuk menemukan Prasasti Lore ini.'}</p>
        </div>
      </div>`;
    })
    .join('');
}

export function renderHeroSelect(engine: GameEngine, activeHero: HeroClassId): void {
  const el = byId('hero-select-grid');
  el.innerHTML = HERO_LIST.map((h) => {
    const em = ELEMENT_META[h.defaultElement];
    const isCurrent = h.id === activeHero;
    return `<div class="upg-item ${isCurrent ? 'current-tier' : ''}" style="border-color:${h.trimColor}88">
      <div>
        <div class="upg-item-head">
          <span class="upg-item-title" style="color:${h.trimColor}">${h.name}</span>
          <span class="upg-tier-tag" style="color:${em.color}">${em.glyph} ${em.name}</span>
        </div>
        <p class="upg-item-desc"><strong>${h.title}</strong> — ${h.desc}</p>
        <p class="upg-item-desc" style="margin-top:6px;color:#e6decb"><strong>Pasif: ${h.passiveName}</strong> · ${h.passiveDesc}</p>
        <p class="upg-item-desc" style="margin-top:6px">
          Q: ${h.skills.q.icon} ${h.skills.q.name}<br/>
          E: ${h.skills.e.icon} ${h.skills.e.name}<br/>
          R: ${h.skills.r.icon} ${h.skills.r.name}
        </p>
      </div>
      <button type="button" class="btn ${isCurrent ? 'gold' : 'primary'} small-btn" data-hero="${h.id}">
        ${isCurrent ? 'Gunakan / Lanjut' : `Pilih ${h.name}`}
      </button>
    </div>`;
  }).join('');

  el.querySelectorAll<HTMLButtonElement>('[data-hero]').forEach((b) =>
    b.addEventListener('click', () => engine.selectHeroClass(b.dataset.hero as HeroClassId))
  );
}

export function renderInventoryPanelV3(engine: GameEngine, snap: UISnapshot): void {
  const prog = snap.progression;
  const syn = snap.derivedStats.synergy;
  byId('inv-gold').textContent = String(prog.gold);
  byId('inv-keys').textContent = String(prog.keys);
  byId('inv-count').textContent = String(prog.inventory.length);

  // Build Presets row
  byId('inv-presets-row').innerHTML = prog.presets
    .map((pr) => {
      const count = Object.values(pr.equippedIds).filter(Boolean).length;
      return `<div class="preset-chip">
        <span><strong>${pr.name}</strong> · ${pr.heroClass.toUpperCase()} (${count})</span>
        <div class="preset-btns">
          <button type="button" class="btn secondary tiny-btn" data-save-preset="${pr.id}">Simpan</button>
          <button type="button" class="btn primary tiny-btn" data-load-preset="${pr.id}">Muat</button>
        </div>
      </div>`;
    })
    .join('');

  // Elemental Synergy strip (3-of-a-kind)
  const countsHtml = ELEMENT_LIST.map((el) => {
    const c = syn.elementCounts[el];
    const m = ELEMENT_META[el];
    const active = c >= 3;
    return `<span class="syn-pill ${active ? 'active' : ''}" style="border-color:${active ? m.color : 'rgba(255,255,255,0.14)'};color:${m.color}">${m.glyph} ${m.name} ${c}/3</span>`;
  }).join('');
  const traitsHtml = syn.activeTraits
    .map((t) => `<div class="trait-banner" style="border-left-color:${ELEMENT_META[t.element].color}"><strong>${t.name}:</strong> ${t.desc}</div>`)
    .join('');
  byId('inv-synergy-bar').innerHTML = `<div class="syn-counts">${countsHtml}</div>${traitsHtml || '<small class="muted-inline">Pasang 3 gear berelemen sama untuk memicu 3-of-a-Kind Synergy!</small>'}`;

  // 6 Equipment Slots
  const slots: { key: EquipmentSlot; label: string }[] = [
    { key: 'weapon', label: 'Weapon' },
    { key: 'helm', label: 'Helm' },
    { key: 'armor', label: 'Armor' },
    { key: 'boots', label: 'Boots' },
    { key: 'relic1', label: 'Relic 1' },
    { key: 'relic2', label: 'Relic 2' },
  ];

  byId('inv-equipped-grid').innerHTML = slots
    .map(({ key, label }) => {
      const it = prog.equipped[key];
      if (!it) {
        return `<div class="upg-item slot-empty"><span class="upg-tier-tag">${label}</span><p class="upg-item-desc">Kosong</p></div>`;
      }
      const rm = RARITY_META[it.rarity];
      const em = it.element ? ELEMENT_META[it.element] : null;
      return `<div class="upg-item" style="border-color:${rm.color}88;background:${rm.bg}">
        <div>
          <div class="upg-item-head">
            <span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span>
            ${em ? `<span class="upg-tier-tag" style="color:${em.color}">${em.glyph}</span>` : ''}
          </div>
          <p class="upg-item-desc">${it.affixes.map((a) => a.label).join(' · ')}</p>
        </div>
        <div class="upg-cost-row">
          <span>${label}</span>
          <button type="button" class="btn secondary tiny-btn" data-unequip="${key}">Lepas</button>
        </div>
      </div>`;
    })
    .join('');

  byId('inv-bag-grid').innerHTML =
    prog.inventory.length === 0
      ? `<p class="muted">Tas kosong. Buka peti, taklukkan Dungeon, atau beli gear di Toko Kaelen.</p>`
      : prog.inventory
          .map((it) => {
            const rm = RARITY_META[it.rarity];
            const em = it.element ? ELEMENT_META[it.element] : null;
            const delta = previewEquipDelta(prog, it);
            return `<div class="upg-item" style="border-color:${rm.color}77;background:${rm.bg}">
              <div>
                <div class="upg-item-head">
                  <span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span>
                  <span class="upg-tier-tag">${em ? `${em.glyph} ` : ''}${rm.label}</span>
                </div>
                <p class="upg-item-desc">${it.affixes.map((a) => a.label).join(' · ')}</p>
                <p class="delta-text">vs aktif: <strong>${delta}</strong></p>
              </div>
              <div class="upg-cost-row">
                <button type="button" class="btn primary tiny-btn" data-equip="${it.id}">Pasang</button>
                <button type="button" class="btn ghost tiny-btn" data-sell="${it.id}">Jual ${it.sellValue}g</button>
              </div>
            </div>`;
          })
          .join('');

  document.querySelectorAll<HTMLButtonElement>('[data-save-preset]').forEach((b) =>
    b.addEventListener('click', () => engine.savePreset(Number(b.dataset.savePreset) as 0 | 1 | 2))
  );
  document.querySelectorAll<HTMLButtonElement>('[data-load-preset]').forEach((b) =>
    b.addEventListener('click', () => engine.loadPreset(Number(b.dataset.loadPreset) as 0 | 1 | 2))
  );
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

export function renderForgePanel(engine: GameEngine, snap: UISnapshot): void {
  byId('forge-gold').textContent = String(snap.gold);
  const allItems = [
    ...Object.values(snap.progression.equipped).filter((x): x is NonNullable<typeof x> => x !== null),
    ...snap.progression.inventory,
  ];
  const body = byId('forge-body');
  if (allItems.length === 0) {
    body.innerHTML = `<p class="muted">Belum ada gear untuk di-reforge. Buka peti atau beli di Kaelen dulu.</p>`;
    return;
  }

  body.innerHTML = allItems
    .map((it) => {
      const rm = RARITY_META[it.rarity];
      const em = it.element ? ELEMENT_META[it.element] : null;
      const btns = ELEMENT_LIST.map((el) => {
        const m = ELEMENT_META[el];
        return `<button type="button" class="elem-btn ${it.element === el ? 'current' : ''}" data-reforge-id="${it.id}" data-reforge-el="${el}" style="border-color:${m.color}" ${snap.gold < 40 || it.element === el ? 'disabled' : ''}>${m.glyph}</button>`;
      }).join('');
      return `<div class="upg-item" style="border-color:${rm.color}77">
        <div>
          <div class="upg-item-head">
            <span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span>
            <span class="upg-tier-tag">${em ? `${em.glyph} ${em.name}` : 'Tanpa Elemen'}</span>
          </div>
          <p class="upg-item-desc">Biaya ubah elemen: <strong>40 Gold</strong></p>
        </div>
        <div class="elem-btn-row">${btns}</div>
      </div>`;
    })
    .join('');

  body.querySelectorAll<HTMLButtonElement>('[data-reforge-id]').forEach((b) =>
    b.addEventListener('click', () =>
      engine.reforgeElement(b.dataset.reforgeId!, b.dataset.reforgeEl as ElementKind)
    )
  );
}

export function renderWorldMapPanel(engine: GameEngine, snap: UISnapshot): void {
  const el = byId('world-map-canvas');
  const lines = WORLD_NODES.flatMap((n) =>
    n.connectedTo.map((targetId) => {
      const t = WORLD_NODES.find((x) => x.id === targetId);
      if (!t || n.id > t.id) return '';
      return `<line x1="${n.xPct}%" y1="${n.yPct}%" x2="${t.xPct}%" y2="${t.yPct}%" stroke="rgba(242,184,87,0.35)" stroke-width="2" stroke-dasharray="5 5" />`;
    })
  ).join('');

  const nodes = WORLD_NODES.map((n) => {
    const isCurrent = snap.currentZone === n.id && !snap.inDungeon;
    const isCleared =
      (n.kind === 'dungeon' && snap.world.clearedDungeons.includes(n.id as DungeonId)) ||
      (n.kind === 'zone' && snap.world.defeatedZoneBosses.includes(n.levelIndex));
    return `<button type="button" class="map-node ${n.kind} ${isCurrent ? 'current' : ''} ${isCleared ? 'cleared' : ''}" style="left:${n.xPct}%;top:${n.yPct}%" data-travel="${n.id}" data-kind="${n.kind}">
      <span class="map-dot">${n.kind === 'hub' ? '⌂' : n.kind === 'dungeon' ? '♜' : '✦'}</span>
      <span class="map-label">${n.name}${isCleared ? ' ✓' : ''}</span>
      <span class="map-sub">${n.subtitle}</span>
    </button>`;
  }).join('');

  el.innerHTML = `<svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}`;

  el.querySelectorAll<HTMLButtonElement>('[data-travel]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.travel!;
      if (b.dataset.kind === 'dungeon') engine.enterDungeon(id as DungeonId, 1);
      else engine.travelToZone(id as WorldZoneId, false);
    })
  );
}

export function renderQuestsPanel(engine: GameEngine, snap: UISnapshot): void {
  const el = byId('quests-body');
  el.innerHTML = snap.world.quests
    .map((q) => {
      const pct = Math.round((q.progress / Math.max(1, q.target)) * 100);
      const statusLabel =
        q.status === 'completed'
          ? 'Selesai'
          : q.status === 'ready'
            ? 'Siap Klaim!'
            : q.status === 'active'
              ? `${q.progress}/${q.target}`
              : 'Tersedia';
      const actionBtn =
        q.status === 'available'
          ? `<button type="button" class="btn primary tiny-btn" data-q-accept="${q.id}">Terima</button>`
          : q.status === 'ready'
            ? `<button type="button" class="btn gold tiny-btn" data-q-claim="${q.id}">Klaim Hadiah</button>`
            : `<span class="upg-tier-tag">${statusLabel}</span>`;
      return `<div class="upg-item ${q.status === 'ready' ? 'current-tier' : q.status === 'completed' ? 'maxed' : ''}">
        <div>
          <div class="upg-item-head">
            <span class="upg-item-title">${q.kind === 'main' ? '★ ' : ''}${q.title}</span>
            <span class="upg-tier-tag">${q.kind === 'main' ? 'Utama' : q.giverNpc?.toUpperCase() ?? 'Side'}</span>
          </div>
          <p class="upg-item-desc">${q.desc}</p>
          <div class="quest-prog-bar"><div style="width:${pct}%"></div></div>
          <p class="upg-item-desc">Hadiah: <strong>+${q.rewardGold}g · +${q.rewardShards} Shards${q.rewardKeys ? ` · +${q.rewardKeys} Kunci` : ''}${q.rewardItemRarity ? ` · Gear ${q.rewardItemRarity}` : ''}</strong></p>
        </div>
        <div class="upg-cost-row"><span>${statusLabel}</span>${actionBtn}</div>
      </div>`;
    })
    .join('');

  el.querySelectorAll<HTMLButtonElement>('[data-q-accept]').forEach((b) =>
    b.addEventListener('click', () => engine.acceptQuestById(b.dataset.qAccept!))
  );
  el.querySelectorAll<HTMLButtonElement>('[data-q-claim]').forEach((b) =>
    b.addEventListener('click', () => engine.claimQuestById(b.dataset.qClaim!))
  );
}

export function renderNpcPanel(engine: GameEngine, snap: UISnapshot): void {
  const npcId = snap.activeNpcId ?? 'sylas';
  const npc = NPCS[npcId];
  byId('npc-tag').textContent = npc.role.toUpperCase();
  byId('npc-title').textContent = npc.name;
  byId('npc-greeting').textContent = npc.greeting;

  const myQuests = snap.world.quests.filter((q) => q.giverNpc === npcId);
  byId('npc-quests').innerHTML = myQuests
    .map((q) => {
      const btn =
        q.status === 'available'
          ? `<button type="button" class="btn primary tiny-btn" data-nq-accept="${q.id}">Terima Misi</button>`
          : q.status === 'ready'
            ? `<button type="button" class="btn gold tiny-btn" data-nq-claim="${q.id}">Klaim Hadiah</button>`
            : `<span class="upg-tier-tag">${q.status === 'completed' ? 'Selesai ✓' : `${q.progress}/${q.target}`}</span>`;
      return `<div class="upg-item">
        <div>
          <div class="upg-item-head"><span class="upg-item-title">${q.title}</span></div>
          <p class="upg-item-desc">${q.desc}</p>
        </div>
        <div class="upg-cost-row"><span>+${q.rewardGold}g · +${q.rewardShards} Shards</span>${btn}</div>
      </div>`;
    })
    .join('');

  byId('npc-quests').querySelectorAll<HTMLButtonElement>('[data-nq-accept]').forEach((b) =>
    b.addEventListener('click', () => engine.acceptQuestById(b.dataset.nqAccept!))
  );
  byId('npc-quests').querySelectorAll<HTMLButtonElement>('[data-nq-claim]').forEach((b) =>
    b.addEventListener('click', () => engine.claimQuestById(b.dataset.nqClaim!))
  );
}

export function renderShopPanelHost(
  engine: GameEngine,
  snap: UISnapshot,
  activeShopTab: 'buy' | 'sell',
  rarityMeta: Record<string, { label: string; color: string; bg: string }>
): void {
  byId('shop-gold').textContent = String(snap.gold);
  const rerollBtn = byId('btn-shop-reroll') as HTMLButtonElement;
  rerollBtn.textContent = `Reroll (${snap.shopRerollCost}g)`;
  rerollBtn.disabled = snap.gold < snap.shopRerollCost;

  const body = byId('shop-body');
  if (activeShopTab === 'buy') {
    body.innerHTML = snap.shopStock
      .map((entry) => {
        const rm = rarityMeta[entry.rarity];
        return `<div class="upg-item" style="border-color:${rm.color}66;background:${rm.bg}">
          <div>
            <div class="upg-item-head"><span class="upg-item-title" style="color:${rm.color}">${entry.icon} ${entry.name}</span><span class="upg-tier-tag">${rm.label}</span></div>
            <p class="upg-item-desc">${entry.desc}</p>
          </div>
          <div class="upg-cost-row">
            <span style="color:#ffd257">● ${entry.priceGold}g</span>
            <button type="button" class="btn primary tiny-btn" data-buy="${entry.id}" ${entry.sold || snap.gold < entry.priceGold ? 'disabled' : ''}>${entry.sold ? 'Terjual' : 'Beli'}</button>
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
              const rm = rarityMeta[it.rarity];
              return `<div class="upg-item" style="border-color:${rm.color}77;background:${rm.bg}">
                <div>
                  <div class="upg-item-head"><span class="upg-item-title" style="color:${rm.color}">${it.icon} ${it.name}</span><span class="upg-tier-tag">${rm.label}</span></div>
                  <p class="upg-item-desc">${it.affixes.map((a) => a.label).join(' · ')}</p>
                </div>
                <div class="upg-cost-row">
                  <span style="color:#ffd257">+${it.sellValue}g</span>
                  <button type="button" class="btn secondary tiny-btn" data-sell-shop="${it.id}">Jual</button>
                </div>
              </div>`;
            })
            .join('');
    body.querySelectorAll<HTMLButtonElement>('[data-sell-shop]').forEach((b) =>
      b.addEventListener('click', () => engine.sellItem(b.dataset.sellShop!))
    );
  }
}
