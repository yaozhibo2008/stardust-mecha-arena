import * as THREE from 'three';

export class CameraRig {
  readonly look = new THREE.Vector3();
  trauma = 0;
  shakeEnabled = true;
  reducedMotion = false;
  private time = 0;
  private readonly desired = new THREE.Vector3();
  private readonly lookDesired = new THREE.Vector3();

  constructor(readonly camera: THREE.PerspectiveCamera) {
    this.camera.fov = 42;
    this.camera.near = 0.2;
    this.camera.far = 220;
  }

  addTrauma(amount: number): void {
    if (!this.shakeEnabled || this.reducedMotion) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  resize(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    const base = 42;
    this.camera.fov = aspect < 0.8 ? 52 : aspect < 1.2 ? 48 : base;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, target: THREE.Vector3, aimX: number, aimZ: number, menuOrbit: boolean): void {
    this.time += dt;
    if (menuOrbit) {
      const a = this.time * 0.18;
      const portrait = this.camera.aspect < 0.85;
      const radius = portrait ? 13.5 : 8.6;
      const height = portrait ? 7.4 : 5.4;
      this.desired.set(Math.sin(a) * radius, height, Math.cos(a) * radius);
      this.lookDesired.set(0, portrait ? 1.4 : 1.9, 0);
    } else {
      const lookAheadX = aimX * 3.4;
      const lookAheadZ = aimZ * 3.4;
      this.desired.set(target.x - aimX * 1.2, 13.8, target.z + 12.6);
      this.lookDesired.set(target.x + lookAheadX, 1.15, target.z + lookAheadZ);
    }
    const follow = 1 - Math.exp(-dt * (menuOrbit ? 2.2 : 6.5));
    this.camera.position.lerp(this.desired, follow);
    this.look.lerp(this.lookDesired, follow);
    this.camera.lookAt(this.look);

    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma;
      const f = this.time * 34;
      this.camera.position.x += Math.sin(f * 1.7) * 0.28 * shake;
      this.camera.position.y += Math.cos(f * 1.3) * 0.18 * shake;
      this.camera.rotation.z += Math.sin(f) * 0.03 * shake;
    }
  }
}
