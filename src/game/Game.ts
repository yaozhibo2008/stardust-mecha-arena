import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { InputController } from '../core/input';
import { QUALITY, type QualityLevel } from '../core/quality';
import { createSeededRandom } from '../core/rng';
import { AudioSystem } from '../systems/audio';
import { CameraRig } from '../systems/camera';
import { VfxSystem } from '../systems/vfx';
import { OverlayUI, type HudModel } from '../ui/overlay';
import { buildOrbitalFoundry, pointHitsCover, resolveCircleAabb, type ArenaWorld } from './arena';
import { buildMechaRig, flashRig, recoverFlash, type MechaRig } from './mechaRig';
import { getMecha, type MechaDef, type MechaId } from './mechas';
import { loadSave, pushLeaderboard, writeSave, type SaveData } from './save';

type Mode = 'menu' | 'play' | 'pause' | 'results';
type EnemyKind = 'rusher' | 'shooter' | 'boss';
type AiState = 'pursue' | 'windup' | 'attack' | 'recover';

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
  phase: 1 | 2;
  attack: 'laser' | 'missiles' | 'shock' | 'shot' | 'dash';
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
}

interface Hazard {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
  damage: number;
  telegraph: number;
  kind: 'missile' | 'shock';
}

const ARENA_NAME = '星环工业港';

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.2, 220);
  private readonly rigCam: CameraRig;
  private readonly input: InputController;
  private readonly audio = new AudioSystem();
  private readonly ui: OverlayUI;
  private readonly vfx: VfxSystem;
  private readonly rng = createSeededRandom(20261231);
  private composer: EffectComposer | null = null;
  private save: SaveData;
  private mode: Mode = 'menu';
  private arena: ArenaWorld | null = null;
  private player: Actor | null = null;
  private enemies: Enemy[] = [];
  private shots: Projectile[] = [];
  private hazards: Hazard[] = [];
  private showcase: MechaRig | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private fill: THREE.DirectionalLight | null = null;
  private nextId = 1;
  private time = 0;
  private fireCd = 0;
  private dashCd = 0;
  private skillCd = 0;
  private energy = 100;
  private ultCharge = 0;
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
    this.ui = new OverlayUI(uiRoot, {
      onStart: () => this.startRun(),
      onHangar: () => this.ui.showHangar(this.save, this.menuMecha),
      onSettings: () => this.ui.showSettings(this.save),
      onBoard: () => this.ui.showBoard(this.save),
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
      onUi: () => {
        this.audio.unlock();
        this.audio.play('ui');
      },
      input: this.input,
    });
    this.scene.fog = new THREE.FogExp2(0x9bb0c2, 0.006);
    this.scene.background = new THREE.Color(0x9bb0c2);
    this.scene.add(this.vfx.group);
    this.applyQuality(this.save.settings.quality);
    this.audio.setVolumes(this.save.settings.bgm, this.save.settings.sfx);
    this.rigCam.shakeEnabled = this.save.settings.shake;
    this.rigCam.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: false });
    window.addEventListener('keydown', () => this.audio.unlock(), { once: false });
    this.ui.showMenu(this.save);
    this.exposeDebug();
    this.loop();
  }

  private buildWorld(): void {
    if (this.arena) this.scene.remove(this.arena.group);
    const q = QUALITY[this.save.settings.quality];
    this.arena = buildOrbitalFoundry(q.shadows, q.extraLights);
    this.scene.add(this.arena.group);
    if (this.sun) this.scene.remove(this.sun);
    if (this.fill) this.scene.remove(this.fill);
    this.sun = new THREE.DirectionalLight(0xffe2c4, 3.3);
    this.sun.position.set(16, 18, 12);
    this.fill = new THREE.DirectionalLight(0x8fb7d8, 0.55);
    this.fill.position.set(-12, 8, -10);
    this.scene.add(this.fill);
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
    this.scene.add(this.sun);
    this.rebuildShowcase();
  }

  private rebuildShowcase(): void {
    if (this.showcase) this.scene.remove(this.showcase.group);
    const def = getMecha(this.menuMecha);
    this.showcase = buildMechaRig(def, QUALITY[this.save.settings.quality].shadows);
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
    if (q.bloom) {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: level === 'high' ? 4 : 0 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), q.bloomStrength, 0.28, 1.05));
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
    const def = getMecha(this.save.selectedMecha);
    const rig = buildMechaRig(def, QUALITY[this.save.settings.quality].shadows);
    this.scene.add(rig.group);
    this.player = {
      id: 0,
      kind: 'player',
      x: 0,
      z: 8,
      vx: 0,
      vz: 0,
      hp: def.maxHp,
      maxHp: def.maxHp,
      radius: def.radius,
      alive: true,
      yaw: Math.PI,
      rig,
      iFrames: 0,
    };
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
    this.audio.setBossMode(false);
    this.spawnWave();
    this.setMode('play');
    this.ui.announce(`第 ${this.wave} 波 · ${ARENA_NAME}`);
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
    this.player = null;
    this.enemies = [];
    this.shots = [];
    this.hazards = [];
  }

  private spawnWave(): void {
    const scale = 1 + Math.max(0, this.wave - 3) * 0.12;
    if (this.wave === 3 || (this.wave > 3 && (this.wave - 3) % 4 === 0)) {
      this.spawnEnemy('boss', 0, -12, scale);
      this.audio.setBossMode(true);
      this.audio.play('siren');
      this.ui.announce('警告 · 泰坦核心·破晓 进入战场');
      return;
    }
    this.audio.setBossMode(false);
    const rushers = 2 + Math.min(4, this.wave);
    const shooters = 1 + Math.min(3, Math.floor(this.wave / 2));
    const points = this.arena!.spawnPoints;
    for (let i = 0; i < rushers; i += 1) {
      const p = points[i % points.length]!;
      this.spawnEnemy('rusher', p.x, p.z, scale);
    }
    for (let i = 0; i < shooters; i += 1) {
      const p = points[(i + 3) % points.length]!;
      this.spawnEnemy('shooter', p.x * 0.8, p.z * 0.8, scale);
    }
    this.ui.announce(`第 ${this.wave} 波敌军接近`);
  }

  private spawnEnemy(kind: EnemyKind, x: number, z: number, scale: number): void {
    const palette =
      kind === 'rusher'
        ? { armor: 0x6a3040, trim: 0xff8aa0, glow: 0xff4d6d, visor: 0xffc0cc, dark: 0x1a1014 }
        : kind === 'shooter'
          ? { armor: 0x6a4a28, trim: 0xffc078, glow: 0xff9a3a, visor: 0xffe0a0, dark: 0x1c140c }
          : { armor: 0x3a3428, trim: 0xffd27a, glow: 0xffb347, visor: 0xfff0c0, dark: 0x14110c };
    const fake: MechaDef = {
      ...getMecha('vanguard-01'),
      scale: kind === 'boss' ? 2.15 : kind === 'shooter' ? 1.08 : 0.9,
      palette,
    };
    const rig = buildMechaRig(fake, QUALITY[this.save.settings.quality].shadows);
    this.scene.add(rig.group);
    const hp = kind === 'boss' ? 920 * scale : kind === 'shooter' ? 70 * scale : 46 * scale;
    this.enemies.push({
      id: this.nextId++,
      kind,
      x,
      z,
      vx: 0,
      vz: 0,
      hp,
      maxHp: hp,
      radius: kind === 'boss' ? 1.7 : kind === 'shooter' ? 0.8 : 0.62,
      alive: true,
      yaw: 0,
      rig,
      iFrames: 0,
      state: 'pursue',
      stateTime: 0,
      cooldown: 0.6 + this.rng() * 0.5,
      telegraph: null,
      phase: 1,
      attack: kind === 'boss' ? 'laser' : kind === 'shooter' ? 'shot' : 'dash',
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
    this.vfx.update(raw, this.camera, window.innerWidth, window.innerHeight);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    (window as unknown as { __ready: boolean }).__ready = true;
  };

  private updateIdle(dt: number): void {
    this.showcase?.update(dt, 0.15, 0, false, this.time);
    if (this.showcase) this.showcase.group.rotation.y += dt * 0.35;
    this.rigCam.update(dt, new THREE.Vector3(0, 0, 0), 0, 1, true);
  }

  private updatePlay(dt: number, raw: number): void {
    const player = this.player;
    const arena = this.arena;
    if (!player || !arena || !player.alive) return;
    this.elapsed += dt;
    const def = getMecha(this.save.selectedMecha);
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
    const speed = def.moveSpeed * (player.iFrames > 0 ? 1.15 : 1);
    player.vx = intent.moveX * speed;
    player.vz = -intent.moveY * speed;
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    this.constrain(player, arena);

    this.energy = Math.min(100, this.energy + dt * 16);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    player.iFrames = Math.max(0, player.iFrames - dt);

    if (intent.dash && this.dashCd <= 0 && this.energy >= 18) this.doDash(player, intent.aimX, intent.aimY, false);
    if (intent.skill && this.skillCd <= 0) this.doSkill(player, def);
    if (intent.ultimate && this.ultCharge >= def.ultimate.chargeNeeded) this.doUlt(player, def);
    if (intent.firing && this.fireCd <= 0) this.firePlayer(player, def);

    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updateHazards(dt);
    this.updateCombo(dt);

    player.rig.group.position.set(player.x, 0, player.z);
    player.rig.group.rotation.y = player.yaw;
    const moving = Math.hypot(player.vx, player.vz) / def.moveSpeed;
    player.rig.update(dt, moving, intent.moveX, intent.firing, this.time);
    recoverFlash(player.rig, raw);

    const living = this.enemies.filter((e) => e.alive);
    if (living.length === 0) {
      this.wave += 1;
      this.score += 250 + this.wave * 40;
      this.spawnWave();
    }

    const boss = living.find((e) => e.kind === 'boss');
    this.rigCam.update(raw, new THREE.Vector3(player.x, 0, player.z), intent.aimX, intent.aimY, false);
    this.ui.updateHud(this.hudModel(def, boss ?? null));
    if (player.hp <= 0) this.finish(false);
  }

  private hudModel(def: MechaDef, boss: Enemy | null): HudModel {
    const p = this.player!;
    return {
      hp: p.hp,
      maxHp: p.maxHp,
      energy: this.energy,
      skillCd: this.skillCd,
      skillMax: def.skill.cooldown,
      ult: this.ultCharge,
      wave: this.wave,
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      arena: ARENA_NAME,
      mecha: def.name,
      weapon: def.weapon.name,
      skill: def.skill.name,
      ultimate: def.ultimate.name,
      bossName: boss ? '泰坦核心·破晓' : null,
      bossHp: boss?.hp ?? 0,
      bossMax: boss?.maxHp ?? 1,
      bossPhase: boss?.phase ?? 1,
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
    this.energy -= plasma ? 28 : 18;
    this.dashCd = plasma ? 0.2 : 0.85;
    player.iFrames = plasma ? 0.38 : 0.22;
    const dist = plasma ? 7.2 : 4.6;
    player.x += ax * dist;
    player.z += ay * dist;
    this.constrain(player, this.arena!);
    this.audio.play(plasma ? 'skill' : 'dash');
    this.vfx.burst(player.x, 1.1, player.z, 0x4de2ff, 10, 5);
    this.rigCam.addTrauma(0.18);
    if (plasma) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - player.x, e.z - player.z) < e.radius + 1.6) this.hurtEnemy(e, 28, true);
      }
    }
  }

  private doSkill(player: Actor, def: MechaDef): void {
    if (this.energy < def.skill.energyCost) return;
    this.skillCd = def.skill.cooldown;
    if (def.skill.kind === 'plasma-dash' || this.save.selectedMecha !== 'vanguard-01') {
      this.doDash(player, this.input.intent.aimX, this.input.intent.aimY, true);
      this.ui.announce(def.skill.name);
      return;
    }
    this.doDash(player, this.input.intent.aimX, this.input.intent.aimY, true);
  }

  private doUlt(player: Actor, def: MechaDef): void {
    this.ultCharge = 0;
    this.audio.play('ult');
    this.ui.announce(def.ultimate.name);
    this.rigCam.addTrauma(0.45);
    const ax = this.input.intent.aimX;
    const az = this.input.intent.aimY;
    const tx = player.x + ax * 8;
    const tz = player.z + az * 8;
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      this.spawnShot(tx + Math.cos(a) * 1.2, tz + Math.sin(a) * 1.2, Math.cos(a), Math.sin(a), 26, 16, true, def.weapon.color);
    }
    this.vfx.burst(tx, 1.4, tz, def.weapon.color, 18, 8);
  }

  private firePlayer(player: Actor, def: MechaDef): void {
    this.fireCd = 1 / def.weapon.fireRate;
    const muzzle = new THREE.Vector3();
    player.rig.muzzle.getWorldPosition(muzzle);
    for (let i = 0; i < def.weapon.pellets; i += 1) {
      const spread = (this.rng() - 0.5) * def.weapon.spread * 2;
      const yaw = player.yaw + spread;
      this.spawnShot(muzzle.x, muzzle.z, Math.sin(yaw), Math.cos(yaw), def.weapon.projectileSpeed, def.weapon.damage, true, def.weapon.color);
    }
    this.vfx.muzzle(muzzle.x, muzzle.y, muzzle.z, def.weapon.color);
    this.audio.play('shot');
  }

  private spawnShot(x: number, z: number, dx: number, dz: number, speed: number, damage: number, fromPlayer: boolean, color: number): void {
    let shot = this.shots.find((s) => !s.active);
    if (!shot) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshBasicMaterial({ color }),
      );
      mesh.userData.noAO = true;
      this.scene.add(mesh);
      shot = { mesh, x, z, vx: 0, vz: 0, life: 0, damage, fromPlayer, radius: 0.16, active: true };
      this.shots.push(shot);
    }
    shot.active = true;
    shot.x = x;
    shot.z = z;
    shot.vx = dx * speed;
    shot.vz = dz * speed;
    shot.life = 1.4;
    shot.damage = damage;
    shot.fromPlayer = fromPlayer;
    shot.mesh.visible = true;
    (shot.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    shot.mesh.position.set(x, 1.15, z);
  }

  private updateShots(dt: number): void {
    const arena = this.arena!;
    for (const s of this.shots) {
      if (!s.active) continue;
      s.life -= dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, 1.15, s.z);
      if (s.life <= 0 || Math.hypot(s.x, s.z) > arena.radius || pointHitsCover(s.x, s.z, arena.covers)) {
        s.active = false;
        s.mesh.visible = false;
        if (pointHitsCover(s.x, s.z, arena.covers)) this.vfx.burst(s.x, 1.1, s.z, 0xffcc88, 5, 3);
        continue;
      }
      if (s.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (Math.hypot(e.x - s.x, e.z - s.z) < e.radius + s.radius) {
            this.hurtEnemy(e, s.damage, false);
            s.active = false;
            s.mesh.visible = false;
            break;
          }
        }
      } else if (this.player?.alive) {
        const p = this.player;
        if (p.iFrames <= 0 && Math.hypot(p.x - s.x, p.z - s.z) < p.radius + s.radius) {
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
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.stateTime += dt;
      e.cooldown = Math.max(0, e.cooldown - dt);
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      e.yaw = Math.atan2(dx, dz);

      if (e.kind === 'boss' && e.hp < e.maxHp * 0.5 && e.phase === 1) {
        e.phase = 2;
        this.ui.announce('破晓过载 · 第二阶段');
        this.audio.play('siren');
        this.spawnEnemy('rusher', e.x + 3, e.z + 2, 1.1);
        this.spawnEnemy('rusher', e.x - 3, e.z + 2, 1.1);
      }

      if (e.state === 'pursue') {
        const desired = e.kind === 'shooter' ? 11 : e.kind === 'boss' ? 8 : 1.6;
        const dir = dist > desired ? 1 : e.kind === 'rusher' ? 1 : -0.35;
        const spd = e.kind === 'boss' ? 3.4 : e.kind === 'shooter' ? 4.2 : 6.6;
        e.x += (dx / dist) * spd * dir * dt;
        e.z += (dz / dist) * spd * dir * dt;
        this.constrain(e, arena);
        if (e.cooldown <= 0 && committed < 2) {
          e.state = 'windup';
          e.stateTime = 0;
          committed += 1;
          this.beginTelegraph(e, player);
        }
      } else if (e.state === 'windup') {
        const wait = e.kind === 'boss' ? 0.85 : e.kind === 'shooter' ? 0.55 : 0.42;
        this.aimTelegraph(e, player);
        if (e.stateTime >= wait) {
          e.state = 'attack';
          e.stateTime = 0;
          this.resolveEnemyAttack(e, player);
        }
      } else if (e.state === 'attack') {
        if (e.kind === 'rusher') {
          e.x += Math.sin(e.yaw) * 14 * dt;
          e.z += Math.cos(e.yaw) * 14 * dt;
          this.constrain(e, arena);
          if (Math.hypot(player.x - e.x, player.z - e.z) < player.radius + e.radius + 0.2) this.hurtPlayer(12);
        }
        if (e.stateTime > (e.kind === 'boss' ? 0.45 : 0.28)) {
          e.state = 'recover';
          e.stateTime = 0;
          this.clearTelegraph(e);
        }
      } else if (e.state === 'recover') {
        if (e.stateTime > (e.kind === 'boss' ? 0.7 : 0.55)) {
          e.state = 'pursue';
          e.cooldown = e.kind === 'boss' ? (e.phase === 2 ? 0.7 : 1.15) : 0.9 + this.rng() * 0.4;
        }
      }

      e.rig.group.position.set(e.x, 0, e.z);
      e.rig.group.rotation.y = e.yaw;
      e.rig.update(dt, e.state === 'pursue' ? 0.8 : 0.2, 0, e.state === 'attack', this.time);
      recoverFlash(e.rig, dt);
    }
  }

  private beginTelegraph(e: Enemy, player: Actor): void {
    this.clearTelegraph(e);
    if (e.kind === 'boss') {
      const cycle: Array<Enemy['attack']> = e.phase === 2 ? ['laser', 'shock', 'missiles'] : ['laser', 'missiles'];
      e.attack = cycle[Math.floor(this.time * 0.7) % cycle.length]!;
    }
    const mat = new THREE.MeshBasicMaterial({
      color: e.kind === 'rusher' ? 0xff4d6d : 0xffb347,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const geo = e.attack === 'laser' || e.attack === 'shot' || e.attack === 'dash'
      ? new THREE.PlaneGeometry(e.kind === 'boss' ? 1.4 : e.attack === 'dash' ? 0.7 : 0.28, e.kind === 'boss' ? 20 : e.attack === 'dash' ? 5.5 : 14)
      : new THREE.RingGeometry(e.attack === 'shock' ? 6.4 : 3.2, e.attack === 'shock' ? 7.1 : 3.7, 28);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.userData.noAO = true;
    this.scene.add(mesh);
    e.telegraph = mesh;
    this.aimTelegraph(e, player);
  }

  private aimTelegraph(e: Enemy, player: Actor): void {
    if (!e.telegraph) return;
    if (e.attack === 'laser' || e.attack === 'shot' || e.attack === 'dash') {
      e.telegraph.position.set((e.x + player.x) / 2, 0.06, (e.z + player.z) / 2);
      e.telegraph.rotation.z = -Math.atan2(player.x - e.x, player.z - e.z);
    } else {
      e.telegraph.position.set(e.attack === 'shock' ? e.x : player.x, 0.06, e.attack === 'shock' ? e.z : player.z);
    }
  }

  private resolveEnemyAttack(e: Enemy, player: Actor): void {
    if (e.attack === 'shot' || (e.kind === 'shooter' && e.attack !== 'dash')) {
      this.spawnShot(e.x, e.z, Math.sin(e.yaw), Math.cos(e.yaw), 22, 10, false, 0xff9a3a);
      this.audio.play('shot');
    } else if (e.attack === 'laser') {
      this.spawnShot(e.x, e.z, Math.sin(e.yaw), Math.cos(e.yaw), 30, e.phase === 2 ? 18 : 14, false, 0xffe08a);
      this.audio.play('skill');
    } else if (e.attack === 'missiles') {
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        this.spawnHazard(player.x + Math.cos(a) * 3.4, player.z + Math.sin(a) * 3.4, 1.3, 16, 'missile');
      }
    } else if (e.attack === 'shock') {
      this.spawnHazard(e.x, e.z, 7.2, 20, 'shock');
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
    this.hazards.push({ mesh, x, z, radius, life: kind === 'shock' ? 0.7 : 0.85, damage, telegraph: kind === 'shock' ? 0.35 : 0.55, kind });
  }

  private updateHazards(dt: number): void {
    const player = this.player!;
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      const h = this.hazards[i]!;
      h.life -= dt;
      h.telegraph -= dt;
      if (h.kind === 'shock') h.radius += dt * 8;
      h.mesh.scale.setScalar(h.kind === 'shock' ? h.radius / 7.2 : 1);
      if (h.telegraph <= 0 && player.alive && player.iFrames <= 0) {
        const d = Math.hypot(player.x - h.x, player.z - h.z);
        if (h.kind === 'shock' ? Math.abs(d - h.radius) < 0.7 : d < h.radius) {
          this.hurtPlayer(h.damage);
          h.telegraph = 99;
        }
      }
      if (h.life <= 0) {
        if (h.kind === 'missile') this.vfx.burst(h.x, 0.8, h.z, 0xffaa44, 10, 6);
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
    e.hp -= damage;
    flashRig(e.rig);
    this.vfx.burst(e.x, 1.3, e.z, 0xffe08a, heavy ? 12 : 6, 5);
    this.vfx.damageNumber(e.x, 2.2, e.z, damage, heavy);
    this.audio.play('hit');
    this.ultCharge = Math.min(100, this.ultCharge + damage * 0.35);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    e.alive = false;
    e.rig.group.visible = false;
    this.clearTelegraph(e);
    this.kills += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 2.5;
    this.recentKills.push(this.elapsed);
    this.recentKills = this.recentKills.filter((t) => this.elapsed - t < 3);
    const mult = 1 + this.combo * 0.1;
    this.score += Math.round((e.kind === 'boss' ? 1200 : e.kind === 'shooter' ? 80 : 55) * mult);
    this.vfx.burst(e.x, 1.2, e.z, 0xff8844, 16, 7);
    this.audio.play(e.kind === 'boss' ? 'explode' : 'break');
    this.hitstop = e.kind === 'boss' ? 0.09 : 0.04;
    this.rigCam.addTrauma(e.kind === 'boss' ? 0.55 : 0.22);
    this.announceKill(e);
    if (e.kind === 'boss') this.ui.announce('Boss 击破 · 泰坦核心·破晓');
  }

  private announceKill(e: Enemy): void {
    if (e.kind === 'boss') return;
    if (this.combo >= 15) this.ui.feed('星尘主宰');
    else if (this.combo >= 8) this.ui.feed('连斩');
    else if (this.recentKills.length >= 3) this.ui.feed('三杀');
    else if (this.recentKills.length >= 2) this.ui.feed('双杀');
    this.audio.play('combo');
  }

  private hurtPlayer(damage: number): void {
    const p = this.player;
    if (!p || !p.alive || p.iFrames > 0) return;
    p.hp -= damage;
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
    const credits = Math.round(this.score / 12 + this.wave * 15);
    this.save.credits += credits;
    const entry = {
      score: this.score,
      wave: this.wave,
      maxCombo: this.maxCombo,
      mechaId: this.save.selectedMecha,
      mechaName: getMecha(this.save.selectedMecha).name,
      date: new Date().toISOString().slice(0, 10),
    };
    const ranked = pushLeaderboard(this.save, entry);
    this.save = ranked.data;
    writeSave(this.save);
    this.setMode('results');
    this.ui.showResults({
      victory,
      wave: this.wave,
      kills: this.kills,
      maxCombo: this.maxCombo,
      score: this.score,
      credits,
      rank: ranked.rank,
    });
  }

  private selectMecha(id: MechaId): void {
    if (!this.save.unlockedMechas.includes(id)) return;
    this.save.selectedMecha = id;
    this.menuMecha = id;
    writeSave(this.save);
    this.rebuildShowcase();
    this.ui.showHangar(this.save, id);
  }

  private unlockMecha(id: MechaId): void {
    const def = getMecha(id);
    if (this.save.unlockedMechas.includes(id) || this.save.credits < def.unlockCost) return;
    this.save.credits -= def.unlockCost;
    this.save.unlockedMechas.push(id);
    writeSave(this.save);
    this.selectMecha(id);
  }

  private exposeDebug(): void {
    const w = window as unknown as {
      __app: { renderer: THREE.WebGLRenderer };
      __ready: boolean;
      __stardust: { finish: (v: boolean) => void; wave: () => number };
    };
    w.__app = { renderer: this.renderer };
    w.__ready = false;
    w.__stardust = {
      finish: (v: boolean) => this.finish(v),
      wave: () => this.wave,
    };
  }
}

