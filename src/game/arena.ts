import * as THREE from 'three';
import type { MapId } from './maps';

export interface CoverBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  height: number;
}

export interface ArenaWorld {
  group: THREE.Group;
  covers: CoverBox[];
  radius: number;
  spawnPoints: THREE.Vector3[];
  floorMat: THREE.MeshStandardMaterial;
  accent: number;
}

function canvasTex(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function addCover(
  group: THREE.Group,
  covers: CoverBox[],
  mat: THREE.Material,
  x: number,
  z: number,
  hw: number,
  hd: number,
  height: number,
  shadows: boolean,
  geo?: THREE.BufferGeometry,
): void {
  const mesh = new THREE.Mesh(geo ?? new THREE.BoxGeometry(hw * 2, height, hd * 2), mat);
  mesh.position.set(x, height / 2, z);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  group.add(mesh);
  covers.push({ x, z, hw, hd, height });
}

function baseArena(
  shadows: boolean,
  extraLights: boolean,
  floorColor: number,
  grid: string,
  accent: number,
  radius: number,
  floorPaint = '#6d8290',
): { group: THREE.Group; covers: CoverBox[]; floorMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const covers: CoverBox[] = [];
  const floorMap = canvasTex((g, s) => {
    g.fillStyle = floorPaint;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = grid;
    g.lineWidth = 2;
    for (let i = 0; i <= s; i += 32) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
  });
  floorMap.repeat.set(10, 10);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorMap, color: floorColor, metalness: 0.38, roughness: 0.52 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.4, 0.5, 48), floorMat);
  floor.position.y = -0.25;
  floor.receiveShadow = shadows;
  group.add(floor);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius - 0.3, 0.18, 8, 64),
    new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.25 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const barrier = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.15, radius + 0.15, 3.2, 48, 1, true),
    new THREE.MeshStandardMaterial({
      color: accent, emissive: accent, emissiveIntensity: 0.55, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  barrier.position.y = 1.6;
  barrier.userData.noAO = true;
  group.add(barrier);

  if (extraLights) {
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd7a0, emissive: accent, emissiveIntensity: 1.3 });
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * (radius - 2.2);
      const z = Math.sin(a) * (radius - 2.2);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.35), lampMat);
      lamp.position.set(x, 3.6, z);
      group.add(lamp);
      const light = new THREE.PointLight(accent, 12, 14, 2);
      light.position.set(x, 3.5, z);
      group.add(light);
    }
  }
  return { group, covers, floorMat };
}

const SPAWNS = [
  new THREE.Vector3(0, 0, -16),
  new THREE.Vector3(14, 0, -8),
  new THREE.Vector3(-14, 0, -8),
  new THREE.Vector3(16, 0, 8),
  new THREE.Vector3(-16, 0, 8),
  new THREE.Vector3(0, 0, 16),
];

export function buildMap(id: MapId, shadows: boolean, extraLights: boolean): ArenaWorld {
  if (id === 'canyon') return buildCanyon(shadows, extraLights);
  if (id === 'ice') return buildIce(shadows, extraLights);
  return buildFoundry(shadows, extraLights);
}

function buildFoundry(shadows: boolean, extraLights: boolean): ArenaWorld {
  const radius = 26;
  const { group, covers, floorMat } = baseArena(shadows, extraLights, 0xe4eef4, 'rgba(170, 230, 245, 0.55)', 0x4de2ff, radius, '#7f97a6');
  const pillar = new THREE.MeshStandardMaterial({ color: 0x4a5560, metalness: 0.55, roughness: 0.4 });
  const crate = new THREE.MeshStandardMaterial({ color: 0x6a5340, metalness: 0.25, roughness: 0.7 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.7, 24), pillar);
  core.position.y = 0.35;
  core.castShadow = shadows;
  group.add(core);
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.3, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a2a, emissiveIntensity: 1.8 }),
  );
  glow.position.y = 0.78;
  group.add(glow);
  for (const [x, z] of [[8, 6], [-8, 6], [8, -6], [-8, -6], [12, 0], [-12, 0], [0, 12], [0, -12]] as Array<[number, number]>) {
    addCover(group, covers, pillar, x, z, 0.85, 0.85, 3.4, shadows);
  }
  addCover(group, covers, crate, 4.5, -10, 1.4, 0.9, 1.3, shadows);
  addCover(group, covers, crate, -5.2, 9.5, 1.2, 1.1, 1.2, shadows);
  addCover(group, covers, crate, 10.5, 9, 1.5, 0.8, 1.15, shadows);
  const crane = new THREE.Mesh(new THREE.BoxGeometry(8, 0.28, 0.4), pillar);
  crane.position.set(-2, 4.4, -14);
  crane.castShadow = shadows;
  group.add(crane);
  return { group, covers, radius, spawnPoints: SPAWNS, floorMat, accent: 0x4de2ff };
}

function buildCanyon(shadows: boolean, extraLights: boolean): ArenaWorld {
  const radius = 27;
  const { group, covers, floorMat } = baseArena(shadows, extraLights, 0xffe0b8, 'rgba(90, 40, 20, 0.2)', 0xff8a45, radius, '#c47848');
  floorMat.metalness = 0.06;
  floorMat.roughness = 0.82;
  const rock = new THREE.MeshStandardMaterial({ color: 0x8a4a32, metalness: 0.08, roughness: 0.9 });
  const ridge = new THREE.MeshStandardMaterial({ color: 0xa85a38, metalness: 0.05, roughness: 0.92 });
  for (const [x, z, h] of [[9, 5, 4.2], [-10, 4, 3.6], [7, -9, 3.8], [-8, -8, 4.6], [13, -2, 3.2], [-13, 2, 3.4]] as Array<[number, number, number]>) {
    addCover(group, covers, rock, x, z, 1.15, 1.05, h, shadows, new THREE.CylinderGeometry(1.05, 1.35, h, 7));
  }
  addCover(group, covers, ridge, 0, 11, 3.2, 0.7, 1.4, shadows);
  addCover(group, covers, ridge, 2, -12, 2.8, 0.8, 1.5, shadows);
  for (let i = 0; i < 5; i += 1) {
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 5 + i, 7), rock);
    const a = (i / 5) * Math.PI * 2 + 0.4;
    mesa.position.set(Math.cos(a) * 36, 2.2, Math.sin(a) * 36);
    mesa.castShadow = shadows;
    group.add(mesa);
  }
  return { group, covers, radius, spawnPoints: SPAWNS, floorMat, accent: 0xff8a45 };
}

function buildIce(shadows: boolean, extraLights: boolean): ArenaWorld {
  const radius = 26;
  const { group, covers, floorMat } = baseArena(shadows, extraLights, 0xe8f6fc, 'rgba(210, 240, 255, 0.62)', 0x8ad8ff, radius, '#8eb4c6');
  floorMat.metalness = 0.62;
  floorMat.roughness = 0.22;
  const ice = new THREE.MeshStandardMaterial({ color: 0xb9e4f5, metalness: 0.35, roughness: 0.18, transparent: true, opacity: 0.88 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x9fd4ea, metalness: 0.2, roughness: 0.3 });
  for (const [x, z] of [[8, 7], [-9, 6], [10, -6], [-8, -8], [0, 13], [0, -13]] as Array<[number, number]>) {
    addCover(group, covers, ice, x, z, 0.7, 0.7, 4.2, shadows, new THREE.ConeGeometry(0.85, 4.2, 6));
  }
  addCover(group, covers, domeMat, 12, 2, 1.6, 1.6, 1.8, shadows, new THREE.SphereGeometry(1.6, 12, 8));
  addCover(group, covers, domeMat, -12, -1, 1.5, 1.5, 1.7, shadows, new THREE.SphereGeometry(1.5, 12, 8));
  const aurora = new THREE.Mesh(
    new THREE.TorusGeometry(18, 0.35, 8, 48, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x7dffd2, transparent: true, opacity: 0.35 }),
  );
  aurora.position.set(0, 10, -8);
  aurora.rotation.x = 0.4;
  aurora.userData.noAO = true;
  group.add(aurora);
  return { group, covers, radius, spawnPoints: SPAWNS, floorMat, accent: 0x8ad8ff };
}

export function resolveCircleAabb(x: number, z: number, radius: number, box: CoverBox): { x: number; z: number } {
  const cx = Math.max(box.x - box.hw, Math.min(x, box.x + box.hw));
  const cz = Math.max(box.z - box.hd, Math.min(z, box.z + box.hd));
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return { x, z };
  if (d2 < 1e-6) {
    const left = x - (box.x - box.hw);
    const right = box.x + box.hw - x;
    const down = z - (box.z - box.hd);
    const up = box.z + box.hd - z;
    const m = Math.min(left, right, down, up);
    if (m === left) return { x: box.x - box.hw - radius, z };
    if (m === right) return { x: box.x + box.hw + radius, z };
    if (m === down) return { x, z: box.z - box.hd - radius };
    return { x, z: box.z + box.hd + radius };
  }
  const d = Math.sqrt(d2);
  const push = (radius - d) / d;
  return { x: x + dx * push, z: z + dz * push };
}

export function pointHitsCover(x: number, z: number, covers: CoverBox[], pad = 0.12): boolean {
  return covers.some((b) => Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad);
}
