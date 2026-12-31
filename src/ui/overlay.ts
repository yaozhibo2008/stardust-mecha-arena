import type { InputController } from '../core/input';
import type { QualityLevel } from '../core/quality';
import { MECHAS, type MechaId } from '../game/mechas';
import type { SaveData } from '../game/save';

export interface HudModel {
  hp: number;
  maxHp: number;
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
  onHelp: () => void;
  onResume: () => void;
  onQuit: () => void;
  onRetry: () => void;
  onQuality: (q: QualityLevel) => void;
  onVolumes: (bgm: number, sfx: number) => void;
  onShake: (on: boolean) => void;
  onSelectMecha: (id: MechaId) => void;
  onUnlock: (id: MechaId) => void;
  onUi: () => void;
  input: InputController;
}

export class OverlayUI {
  private readonly root: HTMLElement;
  private feedTimer = 0;

  constructor(root: HTMLElement, private readonly h: OverlayHandlers) {
    this.root = root;
    this.root.innerHTML = TEMPLATE;
    this.bind();
    this.tickFeed();
  }

  setMode(mode: 'menu' | 'play' | 'pause' | 'results'): void {
    this.root.dataset.mode = mode;
    this.qs('#hud').hidden = mode !== 'play' && mode !== 'pause';
    this.qs('#touch').hidden = mode !== 'play' || !this.isTouch();
    const pause = this.qs('#pause');
    pause.hidden = mode !== 'pause';
    pause.style.display = mode === 'pause' ? 'flex' : 'none';
    this.qs('#menu').hidden = mode !== 'menu';
    this.qs('#results').hidden = mode !== 'results';
  }

  showMenu(save: SaveData): void {
    this.setMode('menu');
    this.qs('#menu-credits').textContent = String(save.credits);
    this.hidePanels();
  }

  showHangar(save: SaveData, selected: MechaId): void {
    this.hidePanels();
    const panel = this.qs('#panel-hangar');
    panel.hidden = false;
    panel.querySelector('.hangar-list')!.innerHTML = MECHAS.map((m) => {
      const unlocked = save.unlockedMechas.includes(m.id);
      const active = m.id === selected;
      return `<button class="hangar-card ${active ? 'active' : ''}" data-id="${m.id}" data-unlocked="${unlocked}">
        <strong>${m.name}</strong>
        <span>${m.codename} · ${m.role}</span>
        <em>${m.weapon.name} / ${m.skill.name} / ${m.ultimate.name}</em>
        <small>${unlocked ? (active ? '当前出击' : '选择出击') : `解锁 ${m.unlockCost} 星尘币`}</small>
      </button>`;
    }).join('');
    panel.querySelectorAll<HTMLButtonElement>('.hangar-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.onUi();
        const id = btn.dataset.id as MechaId;
        if (btn.dataset.unlocked === 'true') this.h.onSelectMecha(id);
        else this.h.onUnlock(id);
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
  }

  showBoard(save: SaveData): void {
    this.hidePanels();
    const panel = this.qs('#panel-board');
    panel.hidden = false;
    const rows = save.leaderboard.length
      ? save.leaderboard.map((r, i) => `<li><b>${i + 1}</b> ${r.score} 分 · 第${r.wave}波 · 连击${r.maxCombo} · ${r.mechaName} · ${r.date}</li>`).join('')
      : '<li>尚无纪录，出击后将写入本地排行榜。</li>';
    panel.querySelector('ol')!.innerHTML = rows;
  }

  showHelp(): void {
    this.hidePanels();
    this.qs('#panel-help').hidden = false;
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
    this.qs('#hp-text').textContent = `${Math.ceil(m.hp)} / ${m.maxHp}`;
    this.qs('#en-fill').style.width = `${m.energy}%`;
    this.qs('#skill-fill').style.width = `${(1 - m.skillCd / m.skillMax) * 100}%`;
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
      const btn = (e.target as HTMLElement).closest('button');
      if (!btn) return;
      this.h.onUi();
      const act = btn.dataset.act;
      if (act === 'start') this.h.onStart();
      if (act === 'hangar') this.h.onHangar();
      if (act === 'settings') this.h.onSettings();
      if (act === 'board') this.h.onBoard();
      if (act === 'help') this.h.onHelp();
      if (act === 'resume') this.h.onResume();
      if (act === 'quit') this.h.onQuit();
      if (act === 'retry') this.h.onRetry();
      if (act === 'close') this.hidePanels();
    });
    this.qs('#set-quality').addEventListener('change', (e) => {
      this.h.onQuality((e.target as HTMLSelectElement).value as QualityLevel);
    });
    const syncVol = () => {
      this.h.onVolumes(
        Number((this.qs('#set-bgm') as HTMLInputElement).value),
        Number((this.qs('#set-sfx') as HTMLInputElement).value),
      );
    };
    this.qs('#set-bgm').addEventListener('input', syncVol);
    this.qs('#set-sfx').addEventListener('input', syncVol);
    this.qs('#set-shake').addEventListener('change', (e) => {
      this.h.onShake((e.target as HTMLInputElement).checked);
    });
    this.bindStick('#stick-left', 'left');
    this.bindStick('#stick-right', 'right');
    this.bindHold('#btn-dash', () => {
      this.h.input.touchDash = true;
    });
    this.bindHold('#btn-skill', () => {
      this.h.input.touchSkill = true;
    });
    this.bindHold('#btn-ult', () => {
      this.h.input.touchUlt = true;
    });
    this.bindHold('#btn-pause', () => {
      this.h.input.touchPause = true;
    });
  }

  private bindHold(sel: string, fn: () => void): void {
    const el = this.qs(sel);
    el.addEventListener('pointerdown', (e) => {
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
      if (m > 1) {
        x /= m;
        y /= m;
      }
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
    <p class="eyebrow">ORBITAL FOUNDRY</p>
    <h1>星尘机甲竞技场</h1>
    <p class="sub">原创程序化机甲 · 星环工业港 · 本地作战纪录</p>
    <p class="credits">星尘币 <b id="menu-credits">0</b></p>
  </div>
  <div class="menu-actions">
    <button data-act="start">开始出击</button>
    <button data-act="hangar">机库 / 升级</button>
    <button data-act="settings">画质与音量</button>
    <button data-act="board">本地排行榜</button>
    <button data-act="help">操作说明</button>
  </div>
  <div id="panel-hangar" class="panel" hidden>
    <h2>机库</h2>
    <div class="hangar-list"></div>
    <button data-act="close">关闭</button>
  </div>
  <div id="panel-settings" class="panel" hidden>
    <h2>设置</h2>
    <label>画质
      <select id="set-quality">
        <option value="high">高</option>
        <option value="medium">中</option>
        <option value="low">低</option>
      </select>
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
  <div id="panel-help" class="panel" hidden>
    <h2>操作说明</h2>
    <p>电脑：WASD 移动，鼠标瞄准，左键射击，右键或 Q 战术技能，R 终极技能，空格冲刺，Esc 暂停。</p>
    <p>手机：左摇杆移动，右摇杆瞄准并在推出死区后自动射击，右侧按钮为冲刺 / 技能 / 终极 / 暂停。</p>
    <button data-act="close">关闭</button>
  </div>
</div>
<div id="hud" class="hud" hidden>
  <div class="hud-tl">
    <div id="arena-text">星环工业港</div>
    <div id="wave-text">第 1 波</div>
    <div class="meter"><i id="hp-fill"></i></div>
    <div id="hp-text">120 / 120</div>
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
`;
