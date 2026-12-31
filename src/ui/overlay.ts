import type { InputController } from '../core/input';
import type { QualityLevel } from '../core/quality';
import { ACHIEVEMENTS, type AchievementId } from '../game/achievements';
import { ATTACHMENTS, SLOT_NAMES, UPGRADES, upgradeCost, type AttachId, type UpgradeId } from '../game/loadout';
import { MAPS, type MapId } from '../game/maps';
import { MECHAS, type MechaId } from '../game/mechas';
import { FINISHES, LIVERIES, type LiveryId, type PaintConfig, type PaintFinish } from '../game/paint';
import { paintFor, type SaveData, type TimeMode, type WeatherMode } from '../game/save';

export interface HudModel {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  energy: number;
  skillCd: number;
  skillMax: number;
  ult: number;
  wave: number;
  score: number;
  combo: number;
  comboTimer: number;
  arena: string;
  mecha: string;
  weapon: string;
  skill: string;
  ultimate: string;
  bossName: string | null;
  bossHp: number;
  bossMax: number;
  bossPhase: number;
}

export interface OverlayHandlers {
  onStart: () => void;
  onHangar: () => void;
  onSettings: () => void;
  onBoard: () => void;
  onAchieve: () => void;
  onHelp: () => void;
  onResume: () => void;
  onQuit: () => void;
  onRetry: () => void;
  onQuality: (q: QualityLevel) => void;
  onVolumes: (bgm: number, sfx: number) => void;
  onShake: (on: boolean) => void;
  onSelectMecha: (id: MechaId) => void;
  onUnlock: (id: MechaId) => void;
  onSelectMap: (id: MapId) => void;
  onTime: (mode: TimeMode) => void;
  onWeather: (mode: WeatherMode) => void;
  onUpgrade: (id: UpgradeId) => void;
  onAttach: (id: AttachId) => void;
  onPaint: (paint: PaintConfig, persist: boolean, refresh: boolean) => void;
  onClaim: (id: AchievementId) => void;
  onUi: () => void;
  input: InputController;
}

export class OverlayUI {
  private readonly root: HTMLElement;
  private feedTimer = 0;
  private hangarTab: 'loadout' | 'paint' = 'loadout';
  private toastTimer = 0;

  constructor(root: HTMLElement, private readonly h: OverlayHandlers) {
    this.root = root;
    this.root.innerHTML = TEMPLATE;
    this.bind();
    this.tickFeed();
  }

  setMode(mode: 'menu' | 'play' | 'pause' | 'results'): void {
    this.root.dataset.mode = mode;
    this.qs('#hud').hidden = mode !== 'play' && mode !== 'pause';
    const touch = mode === 'play' && this.isTouch();
    this.qs('#touch').hidden = !touch;
    this.root.dataset.touch = this.isTouch() ? '1' : '0';
    const pause = this.qs('#pause');
    pause.hidden = mode !== 'pause';
    pause.style.display = mode === 'pause' ? 'flex' : 'none';
    this.qs('#menu').hidden = mode !== 'menu';
    this.qs('#results').hidden = mode !== 'results';
  }

  showMenu(save: SaveData): void {
    this.setMode('menu');
    this.qs('#menu-credits').textContent = String(save.credits);
    this.qs('#map-picks').innerHTML = MAPS.map((m) => `<button data-map="${m.id}" class="${save.selectedMap === m.id ? 'active' : ''}">${m.name}</button>`).join('');
    this.hidePanels();
  }

  showHangar(save: SaveData, selected: MechaId, preview?: PaintConfig | null): void {
    this.hidePanels();
    const panel = this.qs('#panel-hangar');
    panel.hidden = false;
    panel.querySelectorAll<HTMLButtonElement>('[data-hangar-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.hangarTab === this.hangarTab);
    });
    const list = panel.querySelector('.hangar-list') as HTMLElement;
    const paintBox = panel.querySelector('.paint-box') as HTMLElement;
    list.hidden = this.hangarTab !== 'loadout';
    paintBox.hidden = this.hangarTab !== 'paint';
    if (this.hangarTab === 'paint') {
      this.renderPaint(save, selected, paintBox, preview);
      return;
    }
    const mechas = MECHAS.map((m) => {
      const unlocked = save.unlockedMechas.includes(m.id);
      const active = m.id === selected;
      return `<button class="hangar-card ${active ? 'active' : ''}" data-id="${m.id}" data-unlocked="${unlocked}">
        <strong>${m.name}</strong>
        <span>${m.codename} · ${m.role}</span>
        <em>${m.weapon.name} / ${m.skill.name} / ${m.ultimate.name}</em>
        <small>${unlocked ? (active ? '当前出击' : '选择出击') : `解锁 ${m.unlockCost} 星尘币`}</small>
      </button>`;
    }).join('');
    const upgrades = UPGRADES.map((u) => {
      const lv = save.upgrades[u.id];
      const cost = lv >= 5 ? '满级' : `${upgradeCost(lv)} 星尘币`;
      return `<button class="hangar-card" data-up="${u.id}"><strong>${u.name} Lv${lv}</strong><span>${u.blurb}</span><small>${cost}</small></button>`;
    }).join('');
    const attaches = ATTACHMENTS.map((a) => {
      const owned = save.ownedAttachments.includes(a.id);
      const equipped = save.equipped[a.slot] === a.id;
      return `<button class="hangar-card ${equipped ? 'active' : ''}" data-at="${a.id}"><strong>${SLOT_NAMES[a.slot]} · ${a.name}</strong><span>${a.blurb}</span><small>${owned ? (equipped ? '已装备' : '装备') : `购买 ${a.cost}`}</small></button>`;
    }).join('');
    panel.querySelector('.hangar-list')!.innerHTML = `<h3>机甲</h3>${mechas}<h3>升级</h3>${upgrades}<h3>配件</h3>${attaches}`;
    panel.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        const id = btn.dataset.id as MechaId;
        if (btn.dataset.unlocked === 'true') this.h.onSelectMecha(id);
        else this.h.onUnlock(id);
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        this.h.onUpgrade(btn.dataset.up as UpgradeId);
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-at]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        this.h.onAttach(btn.dataset.at as AttachId);
      });
    });
  }

  showSettings(save: SaveData): void {
    this.hidePanels();
    const panel = this.qs('#panel-settings');
    panel.hidden = false;
    (this.qs('#set-quality') as HTMLSelectElement).value = save.settings.quality;
    (this.qs('#set-bgm') as HTMLInputElement).value = String(save.settings.bgm);
    (this.qs('#set-sfx') as HTMLInputElement).value = String(save.settings.sfx);
    (this.qs('#set-shake') as HTMLInputElement).checked = save.settings.shake;
    (this.qs('#set-time') as HTMLSelectElement).value = save.settings.timeMode;
    (this.qs('#set-weather') as HTMLSelectElement).value = save.settings.weather;
  }

  showBoard(save: SaveData): void {
    this.hidePanels();
    const panel = this.qs('#panel-board');
    panel.hidden = false;
    panel.querySelector('ol')!.innerHTML = save.leaderboard.length
      ? save.leaderboard.map((r, i) => `<li><b>${i + 1}</b> ${r.score} 分 · 第${r.wave}波 · 连击${r.maxCombo} · ${r.mechaName} · ${r.date}</li>`).join('')
      : '<li>尚无纪录，出击后将写入本地排行榜。</li>';
  }

  showHelp(): void {
    this.hidePanels();
    this.qs('#panel-help').hidden = false;
  }

  showAchievements(save: SaveData): void {
    this.hidePanels();
    const panel = this.qs('#panel-achieve');
    panel.hidden = false;
    const unlocked = ACHIEVEMENTS.filter((a) => save.achievements[a.id]?.unlocked).length;
    panel.querySelector('.achieve-count')!.textContent = `已解锁 ${unlocked} / ${ACHIEVEMENTS.length}`;
    panel.querySelector('.achieve-list')!.innerHTML = ACHIEVEMENTS.map((a) => {
      const state = save.achievements[a.id] ?? { progress: 0, unlocked: false, claimed: false };
      const pct = Math.min(100, Math.round((state.progress / a.goal) * 100));
      const action = state.claimed ? '已领取' : state.unlocked ? `领取 ${a.reward}` : '未完成';
      return `<div class="achieve-card ${state.unlocked ? 'done' : ''}">
        <strong>${a.name}</strong>
        <span>${a.blurb}</span>
        <div class="meter"><i style="width:${pct}%"></i></div>
        <small>${Math.min(state.progress, a.goal)} / ${a.goal}</small>
        <button data-claim="${a.id}" ${state.unlocked && !state.claimed ? '' : 'disabled'}>${action}</button>
      </div>`;
    }).join('');
    panel.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        this.h.onClaim(btn.dataset.claim as AchievementId);
      });
    });
  }

  toast(title: string, detail: string): void {
    const el = this.qs('#achieve-toast');
    el.hidden = false;
    el.innerHTML = `<b>成就解锁 · ${title}</b><span>${detail}</span>`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    this.toastTimer = 2.6;
  }

  private renderPaint(save: SaveData, selected: MechaId, box: HTMLElement, preview?: PaintConfig | null): void {
    const paint = preview ?? paintFor(save, selected);
    const mecha = MECHAS.find((m) => m.id === selected);
    box.innerHTML = `
      <p class="paint-target">当前机甲 · ${mecha?.name ?? ''}</p>
      <div class="livery-grid">${LIVERIES.map((l) => `<button data-livery="${l.id}" class="${paint.livery === l.id ? 'active' : ''}">${l.name}</button>`).join('')}</div>
      <label>主装甲色 <input id="paint-primary" type="color" value="${paint.primary}" /></label>
      <label>副涂装色 <input id="paint-secondary" type="color" value="${paint.secondary}" /></label>
      <label>能量发光色 <input id="paint-glow" type="color" value="${paint.glow}" /></label>
      <div class="finish-row">${FINISHES.map((f) => `<button data-finish="${f.id}" class="${paint.finish === f.id ? 'active' : ''}">${f.name}</button>`).join('')}</div>
      <button data-act="save-paint">保存涂装</button>`;
    const read = (): PaintConfig => ({
      livery: 'custom',
      primary: (box.querySelector('#paint-primary') as HTMLInputElement).value,
      secondary: (box.querySelector('#paint-secondary') as HTMLInputElement).value,
      glow: (box.querySelector('#paint-glow') as HTMLInputElement).value,
      finish: paint.finish,
      saved: false,
    });
    box.querySelectorAll<HTMLButtonElement>('[data-livery]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        const id = btn.dataset.livery as LiveryId;
        const preset = id === 'factory' || id === 'custom'
          ? { ...paint, livery: id }
          : { livery: id, primary: LIVERIES.find((l) => l.id === id)!.primary, secondary: LIVERIES.find((l) => l.id === id)!.secondary, glow: LIVERIES.find((l) => l.id === id)!.glow, finish: LIVERIES.find((l) => l.id === id)!.finish, saved: false };
        this.h.onPaint(preset, false, true);
      });
    });
    box.querySelectorAll<HTMLButtonElement>('[data-finish]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        const next = read();
        next.finish = btn.dataset.finish as PaintFinish;
        this.h.onPaint(next, false, true);
      });
    });
    for (const id of ['#paint-primary', '#paint-secondary', '#paint-glow']) {
      box.querySelector(id)!.addEventListener('input', () => this.h.onPaint(read(), false, false));
    }
    box.querySelector('[data-act="save-paint"]')!.addEventListener('click', () => {
      this.h.onUi();
      const next = read();
      const liveryBtn = box.querySelector<HTMLButtonElement>('[data-livery].active');
      next.livery = (liveryBtn?.dataset.livery as LiveryId | undefined) ?? 'custom';
      next.finish = paint.finish;
      this.h.onPaint(next, true, true);
    });
  }

  showResults(data: { victory: boolean; wave: number; kills: number; maxCombo: number; score: number; credits: number; rank: number | null }): void {
    this.setMode('results');
    this.qs('#results-title').textContent = data.victory ? '战场肃清' : '机甲失联';
    this.qs('#results-stats').innerHTML = `
      <p>波次 <b>${data.wave}</b></p>
      <p>击杀 <b>${data.kills}</b></p>
      <p>最高连击 <b>${data.maxCombo}</b></p>
      <p>得分 <b>${data.score}</b></p>
      <p>星尘币 <b>+${data.credits}</b></p>
      <p>${data.rank ? `本地排行榜第 ${data.rank} 名` : '未进入前十'}</p>`;
  }

  updateHud(m: HudModel): void {
    this.qs('#hp-fill').style.width = `${(m.hp / m.maxHp) * 100}%`;
    this.qs('#hp-text').textContent = `${Math.ceil(m.hp)} / ${Math.round(m.maxHp)}`;
    this.qs('#sh-fill').style.width = `${m.maxShield ? (m.shield / m.maxShield) * 100 : 0}%`;
    this.qs('#en-fill').style.width = `${m.energy}%`;
    this.qs('#skill-fill').style.width = `${(1 - m.skillCd / Math.max(0.01, m.skillMax)) * 100}%`;
    this.qs('#ult-fill').style.width = `${m.ult}%`;
    this.qs('#wave-text').textContent = `第 ${m.wave} 波`;
    this.qs('#score-text').textContent = String(m.score);
    this.qs('#combo-text').textContent = m.combo > 1 ? `${m.combo} 连击` : '';
    this.qs('#arena-text').textContent = `${m.arena} · ${m.mecha}`;
    this.qs('#weapon-text').textContent = m.weapon;
    const boss = this.qs('#boss-bar');
    boss.hidden = !m.bossName;
    if (m.bossName) {
      this.qs('#boss-name').textContent = `${m.bossName} · 阶段 ${m.bossPhase}`;
      this.qs('#boss-fill').style.width = `${(m.bossHp / m.bossMax) * 100}%`;
    }
  }

  announce(text: string): void {
    const el = this.qs('#announce');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  feed(text: string): void {
    const el = this.qs('#kill-feed');
    el.textContent = text;
    el.classList.add('show');
    this.feedTimer = 1.4;
  }

  private tickFeed(): void {
    const step = () => {
      this.feedTimer -= 0.1;
      if (this.feedTimer <= 0) this.qs('#kill-feed').classList.remove('show');
      this.toastTimer -= 0.1;
      if (this.toastTimer <= 0) {
        const toast = this.qs('#achieve-toast');
        toast.classList.remove('show');
        toast.hidden = true;
      }
      window.setTimeout(step, 100);
    };
    step();
  }

  private hidePanels(): void {
    this.root.querySelectorAll<HTMLElement>('#menu .panel').forEach((p) => {
      p.hidden = true;
    });
  }

  private isTouch(): boolean {
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  }

  private bind(): void {
    this.root.addEventListener('click', (e) => {
      const mapBtn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-map]');
      if (mapBtn?.dataset.map) {
        this.h.onUi();
        this.h.onSelectMap(mapBtn.dataset.map as MapId);
        return;
      }
      const btn = (e.target as HTMLElement).closest('button');
      if (!btn) return;
      this.h.onUi();
      const act = btn.dataset.act;
      if (act === 'start') this.h.onStart();
      if (act === 'hangar') this.h.onHangar();
      if (act === 'settings') this.h.onSettings();
      if (act === 'board') this.h.onBoard();
      if (act === 'achieve') this.h.onAchieve();
      if (act === 'help') this.h.onHelp();
      const tab = btn.dataset.hangarTab;
      if (tab === 'loadout' || tab === 'paint') {
        this.hangarTab = tab;
        this.h.onHangar();
      }
      if (act === 'resume') this.h.onResume();
      if (act === 'quit') this.h.onQuit();
      if (act === 'retry') this.h.onRetry();
      if (act === 'close') this.hidePanels();
    });
    this.qs('#set-quality').addEventListener('change', (e) => this.h.onQuality((e.target as HTMLSelectElement).value as QualityLevel));
    this.qs('#set-time').addEventListener('change', (e) => this.h.onTime((e.target as HTMLSelectElement).value as TimeMode));
    this.qs('#set-weather').addEventListener('change', (e) => this.h.onWeather((e.target as HTMLSelectElement).value as WeatherMode));
    const syncVol = () => this.h.onVolumes(Number((this.qs('#set-bgm') as HTMLInputElement).value), Number((this.qs('#set-sfx') as HTMLInputElement).value));
    this.qs('#set-bgm').addEventListener('input', syncVol);
    this.qs('#set-sfx').addEventListener('input', syncVol);
    this.qs('#set-shake').addEventListener('change', (e) => this.h.onShake((e.target as HTMLInputElement).checked));
    this.bindStick('#stick-left', 'left');
    this.bindStick('#stick-right', 'right');
    this.bindHold('#btn-dash', () => { this.h.input.touchDash = true; });
    this.bindHold('#btn-skill', () => { this.h.input.touchSkill = true; });
    this.bindHold('#btn-ult', () => { this.h.input.touchUlt = true; });
    this.bindHold('#btn-pause', () => { this.h.input.touchPause = true; });
  }

  private bindHold(sel: string, fn: () => void): void {
    this.qs(sel).addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fn();
    });
  }

  private bindStick(sel: string, which: 'left' | 'right'): void {
    const base = this.qs(sel);
    const knob = base.querySelector('.knob') as HTMLElement;
    const set = (x: number, y: number, active: boolean) => {
      const stick = which === 'left' ? this.h.input.leftStick : this.h.input.rightStick;
      stick.x = x;
      stick.y = y;
      stick.active = active;
      knob.style.transform = `translate(${x * 28}px, ${-y * 28}px)`;
    };
    const track = (e: PointerEvent) => {
      const r = base.getBoundingClientRect();
      let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let y = -((e.clientY - (r.top + r.height / 2)) / (r.height / 2));
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      set(x, y, true);
    };
    base.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      base.setPointerCapture(e.pointerId);
      track(e);
    });
    base.addEventListener('pointermove', (e) => {
      if (base.hasPointerCapture(e.pointerId)) track(e);
    });
    const end = (e: PointerEvent) => {
      if (base.hasPointerCapture(e.pointerId)) base.releasePointerCapture(e.pointerId);
      set(0, 0, false);
    };
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
  }

  private qs(sel: string): HTMLElement {
    return this.root.querySelector(sel) as HTMLElement;
  }
}

const TEMPLATE = `
<div id="menu" class="screen menu">
  <div class="brand">
    <p class="eyebrow">STARDUST ARENA</p>
    <h1>星尘机甲竞技场</h1>
    <p class="sub">三座竞技场 · 五台机甲 · 昼夜与天气</p>
    <p class="credits">星尘币 <b id="menu-credits">0</b></p>
    <div id="map-picks" class="map-picks"></div>
  </div>
  <div class="menu-actions">
    <button data-act="start">开始出击</button>
    <button data-act="hangar">机库改装</button>
    <button data-act="settings">画质与环境</button>
    <button data-act="board">本地排行榜</button>
    <button data-act="achieve">成就</button>
    <button data-act="help">操作说明</button>
  </div>
  <div id="panel-hangar" class="panel wide" hidden>
    <h2>机库改装</h2>
    <div class="hangar-tabs">
      <button data-hangar-tab="loadout" class="active">改装</button>
      <button data-hangar-tab="paint">涂装定制</button>
    </div>
    <div class="hangar-list"></div>
    <div class="paint-box" hidden></div>
    <button data-act="close">关闭</button>
  </div>
  <div id="panel-settings" class="panel" hidden>
    <h2>设置</h2>
    <label>画质
      <select id="set-quality"><option value="high">高</option><option value="medium">中</option><option value="low">低</option></select>
    </label>
    <label>昼夜
      <select id="set-time"><option value="day">白昼</option><option value="dusk">黄昏</option><option value="night">星夜</option><option value="cycle">动态循环</option></select>
    </label>
    <label>天气
      <select id="set-weather"><option value="clear">晴朗</option><option value="rain">星尘雨</option><option value="storm">雷暴</option><option value="local">区域天气</option></select>
    </label>
    <label>背景音乐 <input id="set-bgm" type="range" min="0" max="1" step="0.01" /></label>
    <label>音效 <input id="set-sfx" type="range" min="0" max="1" step="0.01" /></label>
    <label class="check"><input id="set-shake" type="checkbox" /> 屏幕震动</label>
    <button data-act="close">关闭</button>
  </div>
  <div id="panel-board" class="panel" hidden>
    <h2>本地排行榜</h2>
    <ol></ol>
    <button data-act="close">关闭</button>
  </div>
  <div id="panel-achieve" class="panel wide" hidden>
    <h2>成就</h2>
    <p class="achieve-count">已解锁 0 / 16</p>
    <div class="achieve-list"></div>
    <button data-act="close">关闭</button>
  </div>
  <div id="panel-help" class="panel" hidden>
    <h2>操作说明</h2>
    <p>电脑：WASD 移动，鼠标瞄准，左键射击，右键或 Q 战术技能，R 终极技能，空格冲刺，Esc 暂停。</p>
    <p>手机：左摇杆移动，右摇杆瞄准并自动射击，右侧为冲刺 / 技能 / 终极 / 暂停。</p>
    <button data-act="close">关闭</button>
  </div>
</div>
<div id="hud" class="hud" hidden>
  <div class="hud-tl">
    <div id="arena-text">星环工业港</div>
    <div id="wave-text">第 1 波</div>
    <div class="meter"><i id="hp-fill"></i></div>
    <div id="hp-text">120 / 120</div>
    <div class="meter shield"><i id="sh-fill"></i></div>
    <div class="meter energy"><i id="en-fill"></i></div>
  </div>
  <div class="hud-tr">
    <div>得分 <b id="score-text">0</b></div>
    <div id="combo-text"></div>
    <div id="weapon-text">脉冲步枪</div>
    <button data-act="quit" class="tiny">菜单</button>
  </div>
  <div id="boss-bar" class="boss-bar" hidden>
    <div id="boss-name">泰坦核心·破晓</div>
    <div class="meter boss"><i id="boss-fill"></i></div>
  </div>
  <div class="hud-bc">
    <div class="meter skill"><i id="skill-fill"></i></div>
    <div class="meter ult"><i id="ult-fill"></i></div>
  </div>
  <div id="announce" class="announce"></div>
  <div id="kill-feed" class="kill-feed"></div>
</div>
<div id="touch" class="touch" hidden>
  <div id="stick-left" class="stick"><div class="knob"></div></div>
  <div id="stick-right" class="stick"><div class="knob"></div></div>
  <button id="btn-dash">冲刺</button>
  <button id="btn-skill">技能</button>
  <button id="btn-ult">终极</button>
  <button id="btn-pause">暂停</button>
</div>
<div id="pause" class="screen dim" hidden>
  <div class="panel static">
    <h2>暂停</h2>
    <button data-act="resume">继续作战</button>
    <button data-act="quit">返回主菜单</button>
  </div>
</div>
<div id="results" class="screen dim" hidden>
  <div class="panel static">
    <h2 id="results-title">机甲失联</h2>
    <div id="results-stats"></div>
    <button data-act="retry">再来一局</button>
    <button data-act="quit">返回主菜单</button>
  </div>
</div>
<div id="achieve-toast" class="achieve-toast" hidden></div>
`;
