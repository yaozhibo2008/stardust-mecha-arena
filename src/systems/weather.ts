import * as THREE from 'three';
import type { QualityLevel } from '../core/quality';
import type { MapId } from '../game/maps';
import type { TimeMode, WeatherMode } from '../game/save';

export interface Atmosphere {
  sky: number;
  fog: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  night: number;
}

const TIME: Record<Exclude<TimeMode, 'cycle'>, Atmosphere> = {
  day: {
    sky: 0x9bb8d0, fog: 0x9bb8d0, fogDensity: 0.0052, sunColor: 0xfff1d6, sunIntensity: 3.15,
    sunPos: new THREE.Vector3(14, 22, 8), hemiSky: 0xd5e8ff, hemiGround: 0x5a5044, hemiIntensity: 0.92, exposure: 1.06, night: 0,
  },
  dusk: {
    sky: 0xd4a07c, fog: 0xd4a07c, fogDensity: 0.0054, sunColor: 0xffc090, sunIntensity: 2.85,
    sunPos: new THREE.Vector3(16, 12, 10), hemiSky: 0xffd2b0, hemiGround: 0x4a3428, hemiIntensity: 0.98, exposure: 1.14, night: 0.25,
  },
  night: {
    sky: 0x1a2c48, fog: 0x1c304c, fogDensity: 0.0064, sunColor: 0xc5d8ff, sunIntensity: 1.42,
    sunPos: new THREE.Vector3(-8, 18, -6), hemiSky: 0x5a7aaa, hemiGround: 0x243044, hemiIntensity: 1.05, exposure: 1.42, night: 1,
  },
};

export class WeatherSystem {
  readonly group = new THREE.Group();
  readonly bolt = new THREE.DirectionalLight(0xe8eeff, 0);
  private readonly positions: Float32Array;
  private readonly geo = new THREE.BufferGeometry();
  private readonly points: THREE.Points;
  private count = 400;
  private mode: 'clear' | 'rain' | 'storm' | 'dust' | 'snow' | 'ember' = 'clear';
  private flash = 0;
  private nextStrike = 4;
  private thunderIn = -1;
  onThunder: ((near: boolean) => void) | null = null;

  constructor() {
    this.positions = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i += 1) this.seed(i);
    const attr = new THREE.BufferAttribute(this.positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', attr);
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ color: 0xddeeff, size: 0.12, transparent: true, opacity: 0.75, depthWrite: false }));
    this.points.frustumCulled = false;
    this.group.add(this.points);
    this.group.userData.noAO = true;
    this.bolt.position.set(8, 20, 4);
  }

  setQuality(level: QualityLevel): void {
    this.count = level === 'high' ? 800 : level === 'medium' ? 360 : 70;
  }

  resolve(timeMode: TimeMode, weather: WeatherMode, map: MapId, elapsed: number): { time: Exclude<TimeMode, 'cycle'>; weather: WeatherSystem['mode'] } {
    let time: Exclude<TimeMode, 'cycle'> = timeMode === 'cycle' ? 'day' : timeMode;
    if (timeMode === 'cycle') {
      const slot = Math.floor(elapsed / 28) % 3;
      time = slot === 0 ? 'day' : slot === 1 ? 'dusk' : 'night';
    }
    let mode: WeatherSystem['mode'] = 'clear';
    if (weather === 'rain') mode = 'rain';
    else if (weather === 'storm') mode = 'storm';
    else if (weather === 'local') mode = map === 'canyon' ? 'dust' : map === 'ice' ? 'snow' : 'ember';
    return { time, weather: mode };
  }

  atmosphere(time: Exclude<TimeMode, 'cycle'>, weather: WeatherSystem['mode']): Atmosphere {
    const base = { ...TIME[time], sunPos: TIME[time].sunPos.clone() };
    if (weather === 'storm' || weather === 'rain') {
      base.sunIntensity *= weather === 'storm' ? 0.28 : 0.55;
      base.fogDensity *= weather === 'storm' ? 1.8 : 1.3;
    }
    if (weather === 'dust') {
      base.fog = 0xc48458;
      base.sky = 0xc48458;
      base.fogDensity *= 1.6;
    }
    if (weather === 'snow') {
      base.fog = time === 'night' ? 0x243850 : 0xd5e6f0;
      base.sky = base.fog;
      if (time === 'night') {
        base.sunIntensity = Math.max(base.sunIntensity, 1.5);
        base.hemiIntensity = Math.max(base.hemiIntensity, 1.1);
        base.exposure = Math.max(base.exposure, 1.45);
      }
    }
    return base;
  }

  applyMode(mode: WeatherSystem['mode']): void {
    this.mode = mode;
    const mat = this.points.material as THREE.PointsMaterial;
    if (mode === 'clear') {
      this.geo.setDrawRange(0, 0);
      return;
    }
    const density = mode === 'storm' ? 1 : mode === 'rain' ? 0.62 : 0.5;
    this.geo.setDrawRange(0, Math.round(this.count * density));
    mat.color.setHex(mode === 'dust' || mode === 'ember' ? 0xe0a070 : mode === 'snow' ? 0xf4fbff : 0xcfe8ff);
    mat.size = mode === 'snow' ? 0.18 : mode === 'dust' ? 0.16 : 0.1;
    mat.opacity = mode === 'storm' ? 0.85 : 0.7;
  }

  update(dt: number, camera: THREE.Camera, elapsed: number): void {
    this.group.position.copy(camera.position);
    this.group.quaternion.copy(camera.quaternion);
    if (this.mode === 'clear') {
      this.bolt.intensity = 0;
      return;
    }
    const fall = this.mode === 'storm' ? 22 : this.mode === 'snow' ? 4 : this.mode === 'dust' || this.mode === 'ember' ? 2.2 : 14;
    const slant = this.mode === 'storm' ? 8 : this.mode === 'dust' ? 6 : 1.4;
    const drawn = this.geo.drawRange.count;
    for (let i = 0; i < drawn; i += 1) {
      const ix = i * 3;
      this.positions[ix] = (this.positions[ix] ?? 0) + slant * dt;
      this.positions[ix + 1] = (this.positions[ix + 1] ?? 0) - fall * dt;
      if ((this.positions[ix + 1] ?? 0) < -8) this.seed(i);
    }
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    if (this.mode === 'storm') {
      this.nextStrike -= dt;
      if (this.nextStrike <= 0) {
        this.flash = 1;
        this.bolt.position.set((Math.random() - 0.5) * 20, 18, (Math.random() - 0.5) * 16);
        this.thunderIn = 0.35 + Math.random() * 1.4;
        this.nextStrike = 3.5 + Math.random() * 4;
      }
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 3.2);
      this.bolt.intensity = this.flash * 4.2;
    } else {
      this.bolt.intensity = 0;
    }
    if (this.thunderIn >= 0) {
      this.thunderIn -= dt;
      if (this.thunderIn < 0) this.onThunder?.(this.flash > 0.2);
    }
    void elapsed;
  }

  private seed(i: number): void {
    const ix = i * 3;
    this.positions[ix] = (Math.random() - 0.5) * 22;
    this.positions[ix + 1] = Math.random() * 16;
    this.positions[ix + 2] = -8 - Math.random() * 28;
  }
}
