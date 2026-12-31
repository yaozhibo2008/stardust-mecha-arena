import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface Floater {
  el: HTMLDivElement;
  life: number;
  x: number;
  y: number;
  z: number;
}

export class VfxSystem {
  readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private cap = 80;
  private readonly sparkGeo = new THREE.SphereGeometry(0.08, 6, 6);
  private readonly sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });
  private readonly flash = document.createElement('div');

  constructor(private readonly overlay: HTMLElement) {
    this.flash.className = 'hit-flash';
    overlay.appendChild(this.flash);
    this.group.userData.noAO = true;
  }

  setCap(cap: number): void {
    this.cap = cap;
    while (this.particles.length < Math.min(cap, 48)) this.spawnSlot();
  }

  burst(x: number, y: number, z: number, color: number, count: number, speed = 6): void {
    const n = Math.min(count, this.cap);
    for (let i = 0; i < n; i += 1) {
      const p = this.acquire();
      if (!p) break;
      p.active = true;
      p.life = 0.28 + Math.random() * 0.18;
      p.maxLife = p.life;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random());
      p.vx = Math.cos(a) * s;
      p.vy = 1.5 + Math.random() * 3;
      p.vz = Math.sin(a) * s;
    }
  }

  muzzle(x: number, y: number, z: number, color: number): void {
    this.burst(x, y, z, color, 4, 3);
  }

  damageNumber(x: number, y: number, z: number, amount: number, crit = false): void {
    const el = document.createElement('div');
    el.className = crit ? 'dmg crit' : 'dmg';
    el.textContent = String(Math.round(amount));
    this.overlay.appendChild(el);
    this.floaters.push({ el, life: 0.7, x, y, z });
  }

  screenFlash(): void {
    this.flash.animate([{ opacity: 0.35 }, { opacity: 0 }], { duration: 120, easing: 'ease-out' });
  }

  update(dt: number, camera: THREE.Camera, width: number, height: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 9 * dt;
      const k = Math.max(0, p.life / p.maxLife);
      p.mesh.scale.setScalar(0.4 + k);
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
    const v = new THREE.Vector3();
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      const f = this.floaters[i]!;
      f.life -= dt;
      f.y += dt * 1.4;
      v.set(f.x, f.y, f.z).project(camera);
      const sx = (v.x * 0.5 + 0.5) * width;
      const sy = (-v.y * 0.5 + 0.5) * height;
      f.el.style.transform = `translate(${sx}px, ${sy}px)`;
      f.el.style.opacity = String(Math.max(0, f.life / 0.7));
      if (f.life <= 0) {
        f.el.remove();
        this.floaters.splice(i, 1);
      }
    }
  }

  private spawnSlot(): void {
    const mesh = new THREE.Mesh(this.sparkGeo, this.sparkMat.clone());
    mesh.visible = false;
    mesh.userData.noAO = true;
    this.group.add(mesh);
    this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, active: false });
  }

  private acquire(): Particle | null {
    let p = this.particles.find((item) => !item.active);
    if (!p && this.particles.length < this.cap) {
      this.spawnSlot();
      p = this.particles[this.particles.length - 1];
    }
    return p ?? null;
  }
}
