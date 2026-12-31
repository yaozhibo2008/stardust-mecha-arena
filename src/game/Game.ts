import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { InputController } from '../core/input';
import { QUALITY, type QualityLevel } from '../core/quality';
import { createSeededRandom } from '../core/rng';
import { AudioSystem, type SfxKind } from '../systems/audio';
import { CameraRig } from '../systems/camera';
import { VfxSystem } from '../systems/vfx';
import { WeatherSystem } from '../systems/weather';
import { OverlayUI, type HudModel } from '../ui/overlay';
import { buildMap, pointHitsCover, resolveCircleAabb, type ArenaWorld } from './arena';
import { ATTACHMENTS, upgradeCost, type AttachId, type SlotId, type UpgradeId } from './loadout';
import { getMap, type MapId } from './maps';
import { buildEnemyRig, buildMechaRig, flashRig, recoverFlash, type MechaRig, type RigKind } from './mechaRig';
import { getMecha, type MechaDef, type MechaId } from './mechas';
import { ACHIEVEMENTS, type AchievementId } from './achievements';
import { applyLivery, resolvePaint, type PaintConfig } from './paint';
import { loadSave, paintFor, pushLeaderboard, writeSave, type SaveData, type TimeMode, type WeatherMode } from './save';

type Mode = 'menu' | 'play' | 'pause' | 'results';
type EnemyKind = 'rusher' | 'shooter' | 'bomber' | 'sniper' | 'support' | 'dawn' | 'carrier';
type AiState = 'pursue' | 'windup' | 'attack' | 'recover';
type AttackKind = 'laser' | 'missiles' | 'shock' | 'shot' | 'dash' | 'bomb' | 'snipe' | 'spread' | 'slam' | 'nova' | 'beam';

interface Actor {
  id: number;
  kind: EnemyKind | 'player';
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  yaw: number;
  rig: MechaRig;
  iFrames: number;
}

interface Enemy extends Actor {
  kind: EnemyKind;
  state: AiState;
  stateTime: number;
  cooldown: number;
  telegraph: THREE.Mesh | null;
  phase: 1 | 2 | 3;
  attack: AttackKind;
  stun: number;
  shield: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  damage: number;
  fromPlayer: boolean;
  radius: number;
  active: boolean;
  pierce: number;
  splash: number;
  chain: number;
  homing: number;
  hitIds: number[];
  crit: boolean;
}

interface Hazard {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
  damage: number;
  telegraph: number;
  kind: 'missile' | 'shock' | 'bomb';
}

interface Funnel {
  mesh: THREE.Mesh;
  angle: number;
  cd: number;
}

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.2, 220);
  private readonly rigCam: CameraRig;
  private readonly input: InputController;
  private readonly audio = new AudioSystem();
  private readonly ui: OverlayUI;
  private readonly vfx: VfxSystem;
  private readonly weather = new WeatherSystem();
  private readonly rng = createSeededRandom(20261231);
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private save: SaveData;
  private mode: Mode = 'menu';
  private arena: ArenaWorld | null = null;
  private player: Actor | null = null;
  private enemies: Enemy[] = [];
  private shots: Projectile[] = [];
  private hazards: Hazard[] = [];
  private funnels: Funnel[] = [];
  private showcase: MechaRig | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private fill: THREE.DirectionalLight | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  private nextId = 1;
  private time = 0;
  private fireCd = 0;
  private dashCd = 0;
  private skillCd = 0;
  private energy = 100;
  private ultCharge = 0;
  private shield = 0;
  private maxShield = 0;
  private critSurge = 0;
  private barrier = 0;
  private funnelTime = 0;
  private wave = 1;
  private score = 0;
  private kills = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private recentKills: number[] = [];
  private elapsed = 0;
  private hitstop = 0;
  private menuMecha: MechaId = 'vanguard-01';
  private previewPaint: PaintConfig | null = null;
  private waveHurt = false;
  private runWeather: 'clear' | 'rain' | 'storm' | 'dust' | 'snow' | 'ember' = 'clear';
  private runTime: 'day' | 'dusk' | 'night' = 'dusk';
  private last = performance.now();
  private running = true;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.save = loadSave();
    this.menuMecha = this.save.selectedMecha;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.rigCam = new CameraRig(this.camera);
    this.input = new InputController(canvas);
    this.vfx = new VfxSystem(uiRoot);
    this.weather.onThunder = () => this.audio.play('thunder');
    this.ui = new OverlayUI(uiRoot, {
      onStart: () => this.startRun(),
      onHangar: () => this.ui.showHangar(this.save, this.menuMecha, this.previewPaint),
      onSettings: () => this.ui.showSettings(this.save),
      onBoard: () => this.ui.showBoard(this.save),
      onAchieve: () => this.ui.showAchievements(this.save),
      onHelp: () => this.ui.showHelp(),
      onResume: () => this.setMode('play'),
      onQuit: () => this.toMenu(),
      onRetry: () => this.startRun(),
      onQuality: (q) => this.applyQuality(q),
      onVolumes: (bgm, sfx) => {
        this.save.settings.bgm = bgm;
        this.save.settings.sfx = sfx;
        this.audio.setVolumes(bgm, sfx);
        writeSave(this.save);
      },
      onShake: (on) => {
        this.save.settings.shake = on;
        this.rigCam.shakeEnabled = on;
        writeSave(this.save);
      },
      onSelectMecha: (id) => this.selectMecha(id),
      onUnlock: (id) => this.unlockMecha(id),
      onSelectMap: (id) => this.selectMap(id),
      onTime: (mode) => this.setTime(mode),
      onWeather: (mode) => this.setWeather(mode),
      onUpgrade: (id) => this.buyUpgrade(id),
      onAttach: (id) => this.toggleAttach(id),
      onPaint: (paint, persist, refresh) => this.setPaint(paint, persist, refresh),
      onClaim: (id) => this.claimAchievement(id),
      onUi: () => {
        this.audio.unlock();
        this.audio.play('ui');
      },
      input: this.input,
    });
    this.scene.add(this.vfx.group);
    this.scene.add(this.weather.group);
    this.scene.add(this.weather.bolt);
    this.applyQuality(this.save.settings.quality);
    this.audio.setVolumes(this.save.settings.bgm, this.save.settings.sfx);
    this.rigCam.shakeEnabled = this.save.settings.shake;
    this.rigCam.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => this.audio.unlock());
    window.addEventListener('keydown', () => this.audio.unlock());
    this.syncProgressAchievements();
    this.ui.showMenu(this.save);
    this.exposeDebug();
    this.loop();
  }

  private stats() {
    const def = getMecha(this.save.selectedMecha);
    const u = this.save.upgrades;
    const eq = this.save.equipped;
    return {
      def,
      damage: def.weapon.damage * (1 + (u.damage - 1) * 0.12),
      fireRate: def.weapon.fireRate * (1 + (u.firerate - 1) * 0.08) * (eq.muzzle === 'rapid-cycler' ? 1.2 : 1),
      skillCd: def.skill.cooldown * (1 - (u.firerate - 1) * 0.06),
      maxHp: def.maxHp * (1 + (u.armor - 1) * 0.1),
      maxShield: def.maxShield * (1 + (u.armor - 1) * 0.12),
      speed: def.moveSpeed * (1 + (u.mobility - 1) * 0.06),
      dashCost: 18 * (1 - (u.mobility - 1) * 0.08),
      dashCd: (eq.aux === 'mag-thruster' ? 0.75 : 1) * 0.85,
      pierce: def.weapon.pierce + (eq.muzzle === 'pierce-rifling' ? 1 : 0),
      crit: (eq.core === 'crit-matrix' ? 0.18 : 0.04) + (this.critSurge > 0 ? 0.35 : 0),
      comboWindow: 2.5 + (eq.aux === 'combo-amp' ? 2.5 : 0),
      scoreMul: eq.aux === 'combo-amp' ? 1.2 : 1,
      ultRate: eq.core === 'overload-cell' ? 1.25 : 1,
      bossMul: eq.muzzle === 'pierce-rifling' ? 1.15 : 1,
      shieldRegen: eq.aux === 'quantum-regen' ? 10 : 4,
    };
  }

  private buildWorld(): void {
    if (this.arena) this.scene.remove(this.arena.group);
    const q = QUALITY[this.save.settings.quality];
    this.arena = buildMap(this.save.selectedMap, q.shadows, q.extraLights);
    this.scene.add(this.arena.group);
    if (this.sun) this.scene.remove(this.sun);
    if (this.fill) this.scene.remove(this.fill);
    if (this.hemi) this.scene.remove(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe2c4, 3.1);
    this.sun.position.set(16, 18, 12);
    this.fill = new THREE.DirectionalLight(0x8fb7d8, 0.55);
    this.fill.position.set(-12, 10, -10);
    this.hemi = new THREE.HemisphereLight(0xcfe4ff, 0x3a3228, 0.85);
    this.scene.add(this.sun, this.fill, this.hemi);
    this.sun.castShadow = q.shadows;
    this.sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 70;
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.03;
    this.weather.setQuality(this.save.settings.quality);
    this.rebuildShowcase();
    this.applyAtmosphere();
  }

  private applyAtmosphere(): void {
    const resolved = this.weather.resolve(this.save.settings.timeMode, this.save.settings.weather, this.save.selectedMap, this.elapsed);
    const atm = this.weather.atmosphere(resolved.time, resolved.weather);
    this.weather.applyMode(resolved.weather);
    this.scene.background = new THREE.Color(atm.sky);
    this.scene.fog = new THREE.FogExp2(atm.fog, atm.fogDensity);
    this.renderer.toneMappingExposure = atm.exposure;
    if (this.sun) {
      this.sun.color.setHex(atm.sunColor);
      this.sun.intensity = atm.sunIntensity;
      this.sun.position.copy(atm.sunPos);
    }
    if (this.hemi) {
      this.hemi.color.setHex(atm.hemiSky);
      this.hemi.groundColor.setHex(atm.hemiGround);
      this.hemi.intensity = atm.hemiIntensity;
    }
    if (this.fill) {
      this.fill.intensity = 0.45 + atm.night * 0.7;
      this.fill.color.setHex(atm.night > 0.6 ? 0x9ec4ff : 0x8fb7d8);
    }
    if (this.bloom) this.bloom.strength = (QUALITY[this.save.settings.quality].bloomStrength || 0.18) + atm.night * 0.16;
    if (this.arena && (resolved.weather === 'rain' || resolved.weather === 'storm')) {
      this.arena.floorMat.roughness = 0.28;
      this.arena.floorMat.metalness = 0.55;
    }
  }

  private rebuildShowcase(): void {
    if (this.showcase) this.scene.remove(this.showcase.group);
    const look = resolvePaint(getMecha(this.menuMecha), this.previewPaint ?? paintFor(this.save, this.menuMecha));
    this.showcase = buildMechaRig(getMecha(this.menuMecha), QUALITY[this.save.settings.quality].shadows, look.palette, look.metal, look.rough);
    this.showcase.group.position.set(0, 0.7, 0);
    this.scene.add(this.showcase.group);
  }

  private applyQuality(level: QualityLevel): void {
    this.save.settings.quality = level;
    writeSave(this.save);
    const q = QUALITY[level];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatioCap));
    this.renderer.shadowMap.enabled = q.shadows;
    this.vfx.setCap(q.particleCap);
    this.composer = null;
    this.bloom = null;
    if (q.bloom) {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: level === 'high' ? 4 : 0 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), q.bloomStrength, 0.28, 1.05);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.resize();
    this.buildWorld();
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.rigCam.resize(w, h);
  }

  private startRun(): void {
    this.audio.unlock();
    this.clearCombat();
    const st = this.stats();
    const look = resolvePaint(st.def, paintFor(this.save, st.def.id));
    const rig = buildMechaRig(st.def, QUALITY[this.save.settings.quality].shadows, look.palette, look.metal, look.rough);
    this.scene.add(rig.group);
    this.player = {
      id: 0, kind: 'player', x: 0, z: 8, vx: 0, vz: 0,
      hp: st.maxHp, maxHp: st.maxHp, radius: st.def.radius, alive: true, yaw: Math.PI, rig, iFrames: 0,
    };
    this.maxShield = st.maxShield;
    this.shield = st.maxShield;
    if (this.showcase) this.showcase.group.visible = false;
    this.wave = 1;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.recentKills = [];
    this.elapsed = 0;
    this.energy = 100;
    this.ultCharge = 0;
    this.skillCd = 0;
    this.dashCd = 0;
    this.critSurge = 0;
    this.barrier = 0;
    this.funnelTime = 0;
    this.audio.setBossMode(false);
    this.waveHurt = false;
    const resolved = this.weather.resolve(this.save.settings.timeMode, this.save.settings.weather, this.save.selectedMap, 0);
    this.runWeather = resolved.weather;
    this.runTime = resolved.time;
    this.spawnWave();
    this.setMode('play');
    this.ui.announce(`第 ${this.wave} 波 · ${getMap(this.save.selectedMap).name}`);
  }

  private toMenu(): void {
    this.clearCombat();
    if (this.showcase) this.showcase.group.visible = true;
    this.audio.setBossMode(false);
    this.setMode('menu');
    this.ui.showMenu(this.save);
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.ui.setMode(mode);
  }

  private clearCombat(): void {
    if (this.player) this.scene.remove(this.player.rig.group);
    for (const e of this.enemies) {
      this.scene.remove(e.rig.group);
      if (e.telegraph) this.scene.remove(e.telegraph);
    }
    for (const s of this.shots) this.scene.remove(s.mesh);
    for (const h of this.hazards) this.scene.remove(h.mesh);
    for (const f of this.funnels) this.scene.remove(f.mesh);
    this.player = null;
    this.enemies = [];
    this.shots = [];
    this.hazards = [];
    this.funnels = [];
  }

  private spawnWave(): void {
    const scale = 1 + Math.max(0, this.wave - 3) * 0.1;
    if (this.wave % 6 === 0) {
      this.spawnEnemy('carrier', 0, -12, scale);
      this.audio.setBossMode(true);
      this.audio.play('siren');
      this.ui.announce('警告 · 深渊母舰·蚀星 进入战场');
      return;
    }
    if (this.wave % 3 === 0) {
      this.spawnEnemy('dawn', 0, -12, scale);
      this.audio.setBossMode(true);
      this.audio.play('siren');
      this.ui.announce('警告 · 泰坦核心·破晓 进入战场');
      return;
    }
    this.audio.setBossMode(false);
    const points = this.arena!.spawnPoints;
    const roster: EnemyKind[] = ['rusher', 'rusher', 'shooter'];
    if (this.wave >= 2) roster.push('bomber', 'sniper');
    if (this.wave >= 4) roster.push('support', 'rusher');
    if (this.wave >= 5) roster.push('shooter', 'bomber');
    roster.forEach((kind, i) => {
      const p = points[i % points.length]!;
      this.spawnEnemy(kind, p.x, p.z, scale);
    });
    this.ui.announce(`第 ${this.wave} 波敌军接近`);
  }

  private spawnEnemy(kind: EnemyKind, x: number, z: number, scale: number): void {
    const rig = buildEnemyRig(kind as RigKind, QUALITY[this.save.settings.quality].shadows);
    this.scene.add(rig.group);
    const hpTable: Record<EnemyKind, number> = {
      rusher: 46, shooter: 70, bomber: 28, sniper: 52, support: 80, dawn: 1100, carrier: 1400,
    };
    const hp = hpTable[kind] * scale;
    const attack: AttackKind = kind === 'rusher' ? 'dash' : kind === 'bomber' ? 'bomb' : kind === 'sniper' ? 'snipe' : kind === 'support' ? 'spread' : kind === 'dawn' ? 'laser' : kind === 'carrier' ? 'beam' : 'shot';
    this.enemies.push({
      id: this.nextId++, kind, x, z, vx: 0, vz: 0, hp, maxHp: hp,
      radius: kind === 'carrier' ? 2.2 : kind === 'dawn' ? 1.7 : kind === 'bomber' ? 0.5 : kind === 'shooter' || kind === 'support' ? 0.8 : 0.62,
      alive: true, yaw: 0, rig, iFrames: 0, state: 'pursue', stateTime: 0,
      cooldown: 0.5 + this.rng() * 0.5, telegraph: null, phase: 1, attack, stun: 0, shield: kind === 'support' ? 30 : 0,
    });
  }

  private loop = (): void => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const raw = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += raw;
    if (this.hitstop > 0) this.hitstop -= raw;
    const dt = this.hitstop > 0 ? raw * 0.08 : raw;
    this.input.consumeEdges();
    const intent = this.input.sample();
    if (intent.pause) {
      if (this.mode === 'play') this.setMode('pause');
      else if (this.mode === 'pause') this.setMode('play');
    }
    if (this.mode === 'play') this.updatePlay(dt, raw);
    else this.updateIdle(raw);
    this.weather.update(raw, this.camera, this.elapsed);
    this.vfx.update(raw, this.camera, window.innerWidth, window.innerHeight);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    (window as unknown as { __ready: boolean }).__ready = true;
  };

  private updateIdle(dt: number): void {
    this.showcase?.update(dt, 0.15, 0, false, this.time);
    if (this.showcase) this.showcase.group.rotation.y += dt * 0.35;
    this.rigCam.update(dt, new THREE.Vector3(0, 0, 0), 0, 1, true);
    this.applyAtmosphere();
  }

  private updatePlay(dt: number, raw: number): void {
    const player = this.player;
    const arena = this.arena;
    if (!player || !arena || !player.alive) return;
    this.elapsed += dt;
    if (this.save.settings.timeMode === 'cycle' && Math.floor(this.elapsed) % 4 === 0) this.applyAtmosphere();
    const st = this.stats();
    const intent = this.input.intent;

    if (intent.usingPointerAim) {
      const ndc = new THREE.Vector3(intent.pointerNdcX, intent.pointerNdcY, 0.5).unproject(this.camera);
      const dir = ndc.sub(this.camera.position).normalize();
      const t = (0.9 - this.camera.position.y) / dir.y;
      const hit = this.camera.position.clone().add(dir.multiplyScalar(t));
      const ax = hit.x - player.x;
      const az = hit.z - player.z;
      const mag = Math.hypot(ax, az) || 1;
      intent.aimX = ax / mag;
      intent.aimY = az / mag;
    }

    player.yaw = Math.atan2(intent.aimX, intent.aimY);
    player.vx = intent.moveX * st.speed;
    player.vz = -intent.moveY * st.speed;
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    this.constrain(player, arena);

    this.energy = Math.min(100, this.energy + dt * 16);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.critSurge = Math.max(0, this.critSurge - dt);
    this.barrier = Math.max(0, this.barrier - dt);
    player.iFrames = Math.max(0, player.iFrames - dt);
    this.shield = Math.min(this.maxShield, this.shield + dt * st.shieldRegen);

    if (intent.dash && this.dashCd <= 0 && this.energy >= st.dashCost) this.doDash(player, intent.aimX, intent.aimY, false);
    if (intent.skill && this.skillCd <= 0) this.doSkill(player);
    if (intent.ultimate && this.ultCharge >= st.def.ultimate.chargeNeeded) this.doUlt(player);
    if (intent.firing && this.fireCd <= 0) this.firePlayer(player);

    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updateHazards(dt);
    this.updateFunnels(dt);
    this.updateCombo(dt);

    player.rig.group.position.set(player.x, 0, player.z);
    player.rig.group.rotation.y = player.yaw;
    player.rig.update(dt, Math.hypot(player.vx, player.vz) / st.speed, intent.moveX, intent.firing, this.time);
    recoverFlash(player.rig, raw);

    if (this.enemies.every((e) => !e.alive)) {
      this.onWaveCleared();
      this.wave += 1;
      this.score += Math.round((250 + this.wave * 40) * st.scoreMul);
      this.waveHurt = false;
      this.spawnWave();
    }

    const boss = this.enemies.find((e) => e.alive && (e.kind === 'dawn' || e.kind === 'carrier')) ?? null;
    this.rigCam.update(raw, new THREE.Vector3(player.x, 0, player.z), intent.aimX, intent.aimY, false);
    this.ui.updateHud(this.hudModel(st.def, boss));
    if (player.hp <= 0) this.finish(false);
  }

  private hudModel(def: MechaDef, boss: Enemy | null): HudModel {
    const p = this.player!;
    return {
      hp: p.hp, maxHp: p.maxHp, shield: this.shield, maxShield: this.maxShield, energy: this.energy,
      skillCd: this.skillCd, skillMax: this.stats().skillCd, ult: this.ultCharge, wave: this.wave, score: this.score,
      combo: this.combo, comboTimer: this.comboTimer, arena: getMap(this.save.selectedMap).name, mecha: def.name,
      weapon: def.weapon.name, skill: def.skill.name, ultimate: def.ultimate.name,
      bossName: boss ? (boss.kind === 'carrier' ? '深渊母舰·蚀星' : '泰坦核心·破晓') : null,
      bossHp: boss?.hp ?? 0, bossMax: boss?.maxHp ?? 1, bossPhase: boss?.phase ?? 1,
    };
  }

  private constrain(actor: Actor, arena: ArenaWorld): void {
    const r = Math.hypot(actor.x, actor.z);
    const max = arena.radius - actor.radius - 0.4;
    if (r > max) {
      actor.x *= max / r;
      actor.z *= max / r;
    }
    for (const box of arena.covers) {
      const next = resolveCircleAabb(actor.x, actor.z, actor.radius, box);
      actor.x = next.x;
      actor.z = next.z;
    }
  }

  private doDash(player: Actor, ax: number, ay: number, plasma: boolean): void {
    const st = this.stats();
    this.energy -= plasma ? st.def.skill.energyCost : st.dashCost;
    this.dashCd = plasma ? 0.2 : st.dashCd;
    player.iFrames = plasma ? 0.38 : 0.22;
    player.x += ax * (plasma ? 7.2 : 4.6);
    player.z += ay * (plasma ? 7.2 : 4.6);
    this.constrain(player, this.arena!);
    this.audio.play(plasma ? 'skill' : 'dash');
    this.vfx.burst(player.x, 1.1, player.z, st.def.palette.glow, 10, 5);
    this.rigCam.addTrauma(0.18);
    if (plasma) {
      for (const e of this.enemies) {
        if (e.alive && Math.hypot(e.x - player.x, e.z - player.z) < e.radius + 1.6) this.hurtEnemy(e, 28, true);
      }
    }
  }

  private doSkill(player: Actor): void {
    const st = this.stats();
    if (this.energy < st.def.skill.energyCost) return;
    this.skillCd = st.skillCd;
    this.ui.announce(st.def.skill.name);
    this.audio.play('skill');
    const kind = st.def.skill.kind;
    if (kind === 'plasma-dash' || kind === 'phase-blink') {
      this.doDash(player, this.input.intent.aimX, this.input.intent.aimY, true);
      if (kind === 'phase-blink') this.critSurge = 2.2;
      return;
    }
    if (kind === 'thermal-nova' || kind === 'emp-ring') {
      const radius = kind === 'emp-ring' ? 7.5 : 6.2;
      this.vfx.burst(player.x, 1, player.z, st.def.palette.glow, 16, 7);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - player.x, e.z - player.z);
        if (d < radius) {
          this.hurtEnemy(e, kind === 'emp-ring' ? 16 : 26, true);
          const push = kind === 'thermal-nova' ? 3.2 : 0.6;
          e.x += ((e.x - player.x) / (d || 1)) * push;
          e.z += ((e.z - player.z) / (d || 1)) * push;
          if (kind === 'emp-ring') e.stun = 1.6;
        }
      }
      return;
    }
    this.barrier = 4.5;
    this.shield = Math.min(this.maxShield, this.shield + 28);
    player.iFrames = 0.4;
    this.vfx.burst(player.x, 1.2, player.z, 0xffe08a, 12, 4);
  }

  private doUlt(player: Actor): void {
    const st = this.stats();
    this.ultCharge = 0;
    this.audio.play('ult');
    this.ui.announce(st.def.ultimate.name);
    this.rigCam.addTrauma(0.45);
    const ax = this.input.intent.aimX;
    const az = this.input.intent.aimY;
    const kind = st.def.ultimate.kind;
    if (kind === 'orbital-barrage' || kind === 'scorch-salvo') {
      const tx = player.x + ax * 8;
      const tz = player.z + az * 8;
      const n = kind === 'scorch-salvo' ? 10 : 14;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2;
        this.spawnHazard(tx + Math.cos(a) * 2.4, tz + Math.sin(a) * 2.4, 1.5, 18, 'missile');
      }
    } else if (kind === 'hyper-rail') {
      for (let i = -4; i <= 4; i += 1) {
        this.spawnShot(player.x, player.z, ax, az, 70, 22, true, st.def.weapon.color, 4, 0, 0, 0, false);
        player.yaw += i * 0.02;
      }
    } else if (kind === 'thunder-overdrive') {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        this.hurtEnemy(e, 30, true);
        this.vfx.burst(e.x, 1.4, e.z, 0x9be7ff, 10, 6);
      }
    } else {
      this.funnelTime = 8;
      this.spawnFunnels();
    }
  }

  private spawnFunnels(): void {
    for (const f of this.funnels) this.scene.remove(f.mesh);
    this.funnels = [];
    for (let i = 0; i < 4; i += 1) {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
      this.scene.add(mesh);
      this.funnels.push({ mesh, angle: (i / 4) * Math.PI * 2, cd: 0 });
    }
  }

  private updateFunnels(dt: number): void {
    if (this.funnelTime <= 0) {
      for (const f of this.funnels) this.scene.remove(f.mesh);
      this.funnels = [];
      return;
    }
    this.funnelTime -= dt;
    const p = this.player!;
    for (const f of this.funnels) {
      f.angle += dt * 1.8;
      f.mesh.position.set(p.x + Math.cos(f.angle) * 2.2, 2.1, p.z + Math.sin(f.angle) * 2.2);
      f.cd -= dt;
      if (f.cd <= 0) {
        const target = this.enemies.find((e) => e.alive);
        if (target) {
          const dx = target.x - f.mesh.position.x;
          const dz = target.z - f.mesh.position.z;
          const mag = Math.hypot(dx, dz) || 1;
          this.spawnShot(f.mesh.position.x, f.mesh.position.z, dx / mag, dz / mag, 36, 8, true, 0xffe08a, 0, 0, 0, 0, false);
          f.cd = 0.35;
        }
      }
    }
  }

  private firePlayer(player: Actor): void {
    const st = this.stats();
    this.fireCd = 1 / st.fireRate;
    const muzzle = new THREE.Vector3();
    player.rig.muzzle.getWorldPosition(muzzle);
    const pellets = st.def.weapon.pellets + (this.save.equipped.muzzle === 'twin-diffuser' ? 2 : 0);
    for (let i = 0; i < pellets; i += 1) {
      const extra = i >= st.def.weapon.pellets;
      const spread = extra ? (i === st.def.weapon.pellets ? -0.18 : 0.18) : (this.rng() - 0.5) * st.def.weapon.spread * 2;
      const yaw = player.yaw + spread;
      const crit = this.rng() < st.crit;
      this.spawnShot(muzzle.x, muzzle.z, Math.sin(yaw), Math.cos(yaw), st.def.weapon.projectileSpeed, st.damage * (crit ? 1.7 : 1), true, st.def.weapon.color, st.pierce, st.def.weapon.splash, st.def.weapon.chain, st.def.weapon.homing, crit);
    }
    this.vfx.muzzle(muzzle.x, muzzle.y, muzzle.z, st.def.weapon.color);
    const sfx: Record<string, SfxKind> = { railgun: 'rail', 'scatter-cannon': 'scatter', 'arc-chain': 'chain', 'micro-missiles': 'missile' };
    this.audio.play(sfx[st.def.weapon.kind] ?? 'shot');
  }

  private spawnShot(x: number, z: number, dx: number, dz: number, speed: number, damage: number, fromPlayer: boolean, color: number, pierce = 0, splash = 0, chain = 0, homing = 0, crit = false): void {
    let shot = this.shots.find((s) => !s.active);
    if (!shot) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color }));
      mesh.userData.noAO = true;
      this.scene.add(mesh);
      shot = { mesh, x, z, vx: 0, vz: 0, life: 0, damage, fromPlayer, radius: 0.16, active: true, pierce, splash, chain, homing, hitIds: [], crit };
      this.shots.push(shot);
    }
    Object.assign(shot, { active: true, x, z, vx: dx * speed, vz: dz * speed, life: 1.5, damage, fromPlayer, pierce, splash, chain, homing, hitIds: [], crit });
    shot.mesh.visible = true;
    (shot.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    shot.mesh.position.set(x, 1.15, z);
  }

  private updateShots(dt: number): void {
    const arena = this.arena!;
    for (const s of this.shots) {
      if (!s.active) continue;
      if (s.homing > 0 && s.fromPlayer) {
        const target = this.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
        if (target) {
          const dx = target.x - s.x;
          const dz = target.z - s.z;
          const mag = Math.hypot(dx, dz) || 1;
          s.vx += (dx / mag) * s.homing * 8 * dt;
          s.vz += (dz / mag) * s.homing * 8 * dt;
        }
      }
      s.life -= dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, 1.15, s.z);
      const blocked = s.pierce <= 0 && pointHitsCover(s.x, s.z, arena.covers);
      if (s.life <= 0 || Math.hypot(s.x, s.z) > arena.radius || blocked) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      if (s.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive || s.hitIds.includes(e.id)) continue;
          if (Math.hypot(e.x - s.x, e.z - s.z) < e.radius + s.radius) {
            const boss = e.kind === 'dawn' || e.kind === 'carrier';
            this.hurtEnemy(e, s.damage * (boss ? this.stats().bossMul : 1), s.crit);
            if (s.splash > 0) {
              for (const o of this.enemies) {
                if (o.alive && o.id !== e.id && Math.hypot(o.x - e.x, o.z - e.z) < s.splash + o.radius) this.hurtEnemy(o, s.damage * 0.45, false);
              }
            }
            if (s.chain > 0) {
              const next = this.enemies.find((o) => o.alive && o.id !== e.id && Math.hypot(o.x - e.x, o.z - e.z) < 6);
              if (next) this.hurtEnemy(next, s.damage * 0.6, false);
            }
            s.hitIds.push(e.id);
            if (s.pierce > 0) s.pierce -= 1;
            else {
              s.active = false;
              s.mesh.visible = false;
            }
            break;
          }
        }
      } else if (this.player?.alive) {
        const p = this.player;
        if (p.iFrames <= 0 && this.barrier <= 0 && Math.hypot(p.x - s.x, p.z - s.z) < p.radius + s.radius) {
          this.hurtPlayer(s.damage);
          s.active = false;
          s.mesh.visible = false;
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const player = this.player!;
    const arena = this.arena!;
    let committed = 0;
    const support = this.enemies.find((e) => e.alive && e.kind === 'support');
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (support && e.id !== support.id && Math.hypot(e.x - support.x, e.z - support.z) < 6) e.shield = Math.min(24, e.shield + dt * 6);
      e.stun = Math.max(0, e.stun - dt);
      if (e.stun > 0) continue;
      e.stateTime += dt;
      e.cooldown = Math.max(0, e.cooldown - dt);
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      e.yaw = Math.atan2(dx, dz);
      this.updateBossPhase(e);

      if (e.state === 'pursue') {
        const desired = e.kind === 'sniper' ? 16 : e.kind === 'shooter' || e.kind === 'support' ? 11 : e.kind === 'dawn' || e.kind === 'carrier' ? 8 : e.kind === 'bomber' ? 1.2 : 1.6;
        const dir = dist > desired ? 1 : e.kind === 'rusher' || e.kind === 'bomber' ? 1 : -0.3;
        const spd = e.kind === 'bomber' || e.kind === 'rusher' ? 7.2 : e.kind === 'dawn' || e.kind === 'carrier' ? 3.2 : 4.2;
        e.x += (dx / dist) * spd * dir * dt;
        e.z += (dz / dist) * spd * dir * dt;
        this.constrain(e, arena);
        if (e.cooldown <= 0 && committed < 3) {
          e.state = 'windup';
          e.stateTime = 0;
          committed += 1;
          this.beginTelegraph(e, player);
        }
      } else if (e.state === 'windup') {
        const wait = e.kind === 'sniper' ? 0.9 : e.kind === 'dawn' || e.kind === 'carrier' ? 0.8 : e.kind === 'bomber' ? 0.5 : 0.45;
        this.aimTelegraph(e, player);
        if (e.stateTime >= wait) {
          e.state = 'attack';
          e.stateTime = 0;
          this.resolveEnemyAttack(e, player);
        }
      } else if (e.state === 'attack') {
        if (e.kind === 'rusher' || e.attack === 'slam') {
          e.x += Math.sin(e.yaw) * 14 * dt;
          e.z += Math.cos(e.yaw) * 14 * dt;
          this.constrain(e, arena);
          if (Math.hypot(player.x - e.x, player.z - e.z) < player.radius + e.radius + 0.2) this.hurtPlayer(e.attack === 'slam' ? 20 : 12);
        }
        if (e.kind === 'bomber' && dist < 1.6) {
          this.spawnHazard(e.x, e.z, 2.4, 22, 'bomb');
          this.hurtEnemy(e, 999, true);
        }
        if (e.stateTime > 0.32) {
          e.state = 'recover';
          e.stateTime = 0;
          this.clearTelegraph(e);
        }
      } else if (e.state === 'recover' && e.stateTime > 0.55) {
        e.state = 'pursue';
        e.cooldown = e.kind === 'dawn' || e.kind === 'carrier' ? (e.phase === 3 ? 0.55 : 0.95) : 0.85 + this.rng() * 0.4;
      }

      e.rig.group.position.set(e.x, e.kind === 'carrier' ? 0.2 : 0, e.z);
      e.rig.group.rotation.y = e.yaw;
      e.rig.update(dt, e.state === 'pursue' ? 0.8 : 0.2, 0, e.state === 'attack', this.time);
      recoverFlash(e.rig, dt);
    }
  }

  private updateBossPhase(e: Enemy): void {
    if (e.kind !== 'dawn' && e.kind !== 'carrier') return;
    const ratio = e.hp / e.maxHp;
    const next: 1 | 2 | 3 = ratio < 0.3 ? 3 : ratio < 0.65 ? 2 : 1;
    if (next !== e.phase) {
      e.phase = next;
      const name = e.kind === 'carrier' ? '蚀星' : '破晓';
      this.ui.announce(`${name} · 第 ${next} 阶段`);
      this.audio.play('siren');
      if (next >= 2) {
        this.spawnEnemy('bomber', e.x + 3, e.z + 2, 1);
        this.spawnEnemy('rusher', e.x - 3, e.z + 2, 1);
      }
    }
  }

  private beginTelegraph(e: Enemy, player: Actor): void {
    this.clearTelegraph(e);
    if (e.kind === 'dawn') {
      const cycle: AttackKind[] = e.phase === 3 ? ['nova', 'shock', 'missiles'] : e.phase === 2 ? ['slam', 'shot', 'laser'] : ['laser', 'missiles'];
      e.attack = cycle[Math.floor(this.time * 0.8) % cycle.length]!;
    } else if (e.kind === 'carrier') {
      const cycle: AttackKind[] = e.phase === 3 ? ['nova', 'beam', 'missiles'] : e.phase === 2 ? ['beam', 'missiles'] : ['beam', 'spread'];
      e.attack = cycle[Math.floor(this.time * 0.7) % cycle.length]!;
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0xff7a55, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
    const lane = e.attack === 'laser' || e.attack === 'shot' || e.attack === 'dash' || e.attack === 'snipe' || e.attack === 'beam' || e.attack === 'slam';
    const geo = lane
      ? new THREE.PlaneGeometry(e.attack === 'snipe' || e.attack === 'beam' ? 0.22 : 0.7, e.attack === 'snipe' ? 22 : 8)
      : new THREE.RingGeometry(e.attack === 'bomb' ? 1.8 : 3.2, e.attack === 'bomb' ? 2.4 : 3.8, 24);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);
    e.telegraph = mesh;
    this.aimTelegraph(e, player);
  }

  private aimTelegraph(e: Enemy, player: Actor): void {
    if (!e.telegraph) return;
    const lane = e.attack === 'laser' || e.attack === 'shot' || e.attack === 'dash' || e.attack === 'snipe' || e.attack === 'beam' || e.attack === 'slam';
    if (lane) {
      e.telegraph.position.set((e.x + player.x) / 2, 0.06, (e.z + player.z) / 2);
      e.telegraph.rotation.z = -Math.atan2(player.x - e.x, player.z - e.z);
    } else {
      e.telegraph.position.set(e.attack === 'shock' || e.attack === 'nova' ? e.x : player.x, 0.06, e.attack === 'shock' || e.attack === 'nova' ? e.z : player.z);
    }
  }

  private resolveEnemyAttack(e: Enemy, player: Actor): void {
    if (e.attack === 'shot' || e.attack === 'snipe' || e.attack === 'laser' || e.attack === 'beam') {
      const dmg = e.attack === 'snipe' ? 18 : e.attack === 'beam' ? 14 : 10;
      this.spawnShot(e.x, e.z, Math.sin(e.yaw), Math.cos(e.yaw), e.attack === 'snipe' ? 40 : 24, dmg, false, 0xff9a3a);
      this.audio.play(e.attack === 'snipe' ? 'rail' : 'shot');
    } else if (e.attack === 'spread') {
      for (const off of [-0.2, 0, 0.2]) this.spawnShot(e.x, e.z, Math.sin(e.yaw + off), Math.cos(e.yaw + off), 20, 8, false, 0x7dffc8);
    } else if (e.attack === 'missiles' || e.attack === 'nova') {
      const n = e.attack === 'nova' ? 10 : 6;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2;
        this.spawnHazard(player.x + Math.cos(a) * 3.2, player.z + Math.sin(a) * 3.2, 1.3, 16, 'missile');
      }
    } else if (e.attack === 'shock') {
      this.spawnHazard(e.x, e.z, 7.2, 20, 'shock');
    } else if (e.attack === 'bomb') {
      this.spawnHazard(e.x, e.z, 2.4, 18, 'bomb');
    }
  }

  private spawnHazard(x: number, z: number, radius: number, damage: number, kind: Hazard['kind']): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.7, radius, 24),
      new THREE.MeshBasicMaterial({ color: kind === 'shock' ? 0xff5533 : 0xffaa44, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.08, z);
    this.scene.add(mesh);
    this.hazards.push({ mesh, x, z, radius, life: 0.8, damage, telegraph: 0.45, kind });
  }

  private updateHazards(dt: number): void {
    const player = this.player!;
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      const h = this.hazards[i]!;
      h.life -= dt;
      h.telegraph -= dt;
      if (h.kind === 'shock') h.radius += dt * 8;
      if (h.telegraph <= 0 && player.alive && player.iFrames <= 0 && this.barrier <= 0) {
        const d = Math.hypot(player.x - h.x, player.z - h.z);
        if (h.kind === 'shock' ? Math.abs(d - h.radius) < 0.7 : d < h.radius) {
          this.hurtPlayer(h.damage);
          h.telegraph = 99;
        }
      }
      if (h.life <= 0) {
        this.scene.remove(h.mesh);
        this.hazards.splice(i, 1);
      }
    }
  }

  private clearTelegraph(e: Enemy): void {
    if (e.telegraph) {
      this.scene.remove(e.telegraph);
      e.telegraph = null;
    }
  }

  private hurtEnemy(e: Enemy, damage: number, heavy: boolean): void {
    if (!e.alive) return;
    let left = damage;
    if (e.shield > 0) {
      const absorb = Math.min(e.shield, left);
      e.shield -= absorb;
      left -= absorb;
    }
    e.hp -= left;
    flashRig(e.rig);
    this.vfx.burst(e.x, 1.3, e.z, 0xffe08a, heavy ? 12 : 6, 5);
    this.vfx.damageNumber(e.x, 2.2, e.z, damage, heavy);
    this.audio.play('hit');
    this.ultCharge = Math.min(100, this.ultCharge + damage * 0.35 * this.stats().ultRate);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    e.alive = false;
    e.rig.group.visible = false;
    this.clearTelegraph(e);
    this.kills += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.bumpAchievement('first-blood', 1);
    this.bumpAchievement('combo-nova', this.combo);
    this.bumpAchievement('combo-lord', this.combo);
    if (e.kind === 'dawn') this.bumpAchievement('dawn-ender', 1);
    if (e.kind === 'carrier') this.bumpAchievement('carrier-hunter', 1);
    this.comboTimer = this.stats().comboWindow;
    this.recentKills.push(this.elapsed);
    this.recentKills = this.recentKills.filter((t) => this.elapsed - t < 3);
    const boss = e.kind === 'dawn' || e.kind === 'carrier';
    this.score += Math.round((boss ? 1400 : 70) * (1 + this.combo * 0.1) * this.stats().scoreMul);
    if (this.save.equipped.core === 'nano-repair' && this.player) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 8);
      this.shield = Math.min(this.maxShield, this.shield + 6);
    }
    this.vfx.burst(e.x, 1.2, e.z, 0xff8844, 16, 7);
    this.audio.play(boss ? 'explode' : 'break');
    this.hitstop = boss ? 0.09 : 0.04;
    this.rigCam.addTrauma(boss ? 0.55 : 0.22);
    this.announceKill(e);
    if (boss) this.ui.announce(`Boss 击破 · ${e.kind === 'carrier' ? '深渊母舰·蚀星' : '泰坦核心·破晓'}`);
  }

  private announceKill(e: Enemy): void {
    if (e.kind === 'dawn' || e.kind === 'carrier') return;
    if (this.combo >= 15) this.ui.feed('星尘主宰');
    else if (this.combo >= 8) this.ui.feed('连斩');
    else if (this.recentKills.length >= 3) this.ui.feed('三杀');
    else if (this.recentKills.length >= 2) this.ui.feed('双杀');
    this.audio.play('combo');
  }

  private hurtPlayer(damage: number): void {
    const p = this.player;
    if (!p || !p.alive || p.iFrames > 0 || this.barrier > 0) return;
    let left = damage;
    if (this.shield > 0) {
      const absorb = Math.min(this.shield, left);
      this.shield -= absorb;
      left -= absorb;
    }
    p.hp -= left;
    this.waveHurt = true;
    p.iFrames = 0.35;
    flashRig(p.rig, 2.6);
    this.audio.play('hurt');
    this.rigCam.addTrauma(0.32);
    this.vfx.screenFlash();
    this.combo = 0;
    if (p.hp <= 0) this.finish(false);
  }

  private updateCombo(dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
  }

  private finish(victory: boolean): void {
    if (this.mode === 'results') return;
    if (this.player) this.player.alive = false;
    const credits = Math.round(this.score / 10 + this.wave * 18);
    this.save.credits += credits;
    const ranked = pushLeaderboard(this.save, {
      score: this.score, wave: this.wave, maxCombo: this.maxCombo,
      mechaId: this.save.selectedMecha, mechaName: getMecha(this.save.selectedMecha).name,
      date: new Date().toISOString().slice(0, 10),
    });
    this.save = ranked.data;
    writeSave(this.save);
    this.setMode('results');
    this.ui.showResults({ victory, wave: this.wave, kills: this.kills, maxCombo: this.maxCombo, score: this.score, credits, rank: ranked.rank });
  }

  private selectMecha(id: MechaId): void {
    if (!this.save.unlockedMechas.includes(id)) return;
    this.save.selectedMecha = id;
    this.menuMecha = id;
    this.previewPaint = null;
    writeSave(this.save);
    this.rebuildShowcase();
    this.ui.showHangar(this.save, id, this.previewPaint);
  }

  private unlockMecha(id: MechaId): void {
    const def = getMecha(id);
    if (this.save.unlockedMechas.includes(id) || this.save.credits < def.unlockCost) return;
    this.save.credits -= def.unlockCost;
    this.save.unlockedMechas.push(id);
    writeSave(this.save);
    this.syncProgressAchievements();
    this.selectMecha(id);
  }

  private selectMap(id: MapId): void {
    this.save.selectedMap = id;
    writeSave(this.save);
    this.buildWorld();
    this.ui.showMenu(this.save);
  }

  private setTime(mode: TimeMode): void {
    this.save.settings.timeMode = mode;
    writeSave(this.save);
    this.applyAtmosphere();
    this.ui.showSettings(this.save);
  }

  private setWeather(mode: WeatherMode): void {
    this.save.settings.weather = mode;
    writeSave(this.save);
    this.applyAtmosphere();
    this.ui.showSettings(this.save);
  }

  private buyUpgrade(id: UpgradeId): void {
    const lv = this.save.upgrades[id];
    if (lv >= 5) return;
    const cost = upgradeCost(lv);
    if (this.save.credits < cost) return;
    this.save.credits -= cost;
    this.save.upgrades[id] = lv + 1;
    writeSave(this.save);
    this.syncProgressAchievements();
    this.ui.showHangar(this.save, this.menuMecha, this.previewPaint);
  }

  private toggleAttach(id: AttachId): void {
    const def = ATTACHMENTS.find((a) => a.id === id);
    if (!def) return;
    if (!this.save.ownedAttachments.includes(id)) {
      if (this.save.credits < def.cost) return;
      this.save.credits -= def.cost;
      this.save.ownedAttachments.push(id);
    }
    const slot: SlotId = def.slot;
    this.save.equipped[slot] = this.save.equipped[slot] === id ? null : id;
    writeSave(this.save);
    this.syncProgressAchievements();
    this.ui.showHangar(this.save, this.menuMecha, this.previewPaint);
  }

  private jumpWave(n: number): void {
    if (this.mode !== 'play' || !this.arena) return;
    for (const e of this.enemies) {
      this.scene.remove(e.rig.group);
      if (e.telegraph) this.scene.remove(e.telegraph);
    }
    this.enemies = [];
    this.wave = Math.max(1, Math.floor(n));
    this.spawnWave();
  }

  private hurtBoss(amount: number): void {
    const boss = this.enemies.find((e) => e.alive && (e.kind === 'dawn' || e.kind === 'carrier'));
    if (boss) this.hurtEnemy(boss, amount, true);
  }

  private probe(): Record<string, number | string | boolean | null> {
    const st = this.stats();
    const boss = this.enemies.find((e) => e.alive && (e.kind === 'dawn' || e.kind === 'carrier'));
    return {
      wave: this.wave,
      enemies: this.enemies.filter((e) => e.alive).length,
      shots: this.shots.filter((s) => s.active).length,
      mecha: st.def.id,
      weapon: st.def.weapon.kind,
      fireRate: st.fireRate,
      pierce: st.pierce,
      crit: st.crit,
      dashCd: st.dashCd,
      comboWindow: st.comboWindow,
      scoreMul: st.scoreMul,
      ultRate: st.ultRate,
      bossMul: st.bossMul,
      shieldRegen: st.shieldRegen,
      hp: this.player?.hp ?? 0,
      ultCharge: this.ultCharge,
      funnels: this.funnels.length,
      hazards: this.hazards.length,
      boss: boss?.kind ?? null,
      bossPhase: boss?.phase ?? 0,
      telegraph: Boolean(boss?.telegraph),
    };
  }

  private fillUlt(): void {
    this.ultCharge = 100;
  }

  private wound(amount: number): void {
    if (this.player) this.hurtPlayer(amount);
  }

  private setPaint(paint: PaintConfig, persist: boolean, refresh: boolean): void {
    const def = getMecha(this.menuMecha);
    const next: PaintConfig = paint.livery === 'factory' ? applyLivery(def, 'factory') : { ...paint };
    this.previewPaint = next;
    this.rebuildShowcase();
    if (persist) {
      next.saved = true;
      this.save.paints[this.menuMecha] = { ...next };
      this.previewPaint = null;
      writeSave(this.save);
      if (next.livery !== 'factory') this.bumpAchievement('paint-master', 1);
      const savedCount = Object.values(this.save.paints).filter((item) => item.saved).length;
      this.bumpAchievement('paint-tour', savedCount);
      this.rebuildShowcase();
      this.ui.announce('涂装已保存');
    }
    if (refresh) this.ui.showHangar(this.save, this.menuMecha, this.previewPaint);
  }

  private onWaveCleared(): void {
    if (!this.waveHurt) this.bumpAchievement('untouched', 1);
    if (this.wave >= 3 && this.runWeather === 'storm') this.bumpAchievement('storm-runner', 1);
    if (this.wave >= 3 && this.runTime === 'night') this.bumpAchievement('night-ace', 1);
    if (this.wave + 1 >= 10) this.bumpAchievement('wave-ten', this.wave + 1);
  }

  private syncProgressAchievements(): void {
    const maxUpgrade = Math.max(...Object.values(this.save.upgrades));
    this.bumpAchievement('arms-max', maxUpgrade);
    const slots = [this.save.equipped.muzzle, this.save.equipped.core, this.save.equipped.aux].filter(Boolean).length;
    this.bumpAchievement('attach-expert', slots);
    this.bumpAchievement('collector', this.save.unlockedMechas.length);
    this.bumpAchievement('full-roster', this.save.unlockedMechas.length);
  }

  private bumpAchievement(id: AchievementId, progress: number): void {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    const state = this.save.achievements[id];
    if (!def || !state || state.unlocked) return;
    state.progress = Math.max(state.progress, progress);
    if (state.progress >= def.goal) {
      state.unlocked = true;
      writeSave(this.save);
      this.ui.toast(def.name, def.blurb);
      this.audio.play('unlock');
    } else {
      writeSave(this.save);
    }
  }

  private claimAchievement(id: AchievementId): void {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    const state = this.save.achievements[id];
    if (!def || !state || !state.unlocked || state.claimed) return;
    state.claimed = true;
    this.save.credits += def.reward;
    writeSave(this.save);
    this.qsCredits();
    this.ui.showAchievements(this.save);
  }

  private qsCredits(): void {
    this.ui.showMenu(this.save);
  }

  private exposeDebug(): void {
    const w = window as unknown as {
      __app: { renderer: THREE.WebGLRenderer };
      __ready: boolean;
      __stardust: {
        finish: (v: boolean) => void;
        wave: () => number;
        jumpWave: (n: number) => void;
        hurtBoss: (amount: number) => void;
        fillUlt: () => void;
        wound: (amount: number) => void;
        probe: () => Record<string, number | string | boolean | null>;
      };
    };
    w.__app = { renderer: this.renderer };
    w.__ready = false;
    w.__stardust = {
      finish: (v: boolean) => this.finish(v),
      wave: () => this.wave,
      jumpWave: (n: number) => this.jumpWave(n),
      hurtBoss: (amount: number) => this.hurtBoss(amount),
      fillUlt: () => this.fillUlt(),
      wound: (amount: number) => this.wound(amount),
      probe: () => this.probe(),
    };
  }
}
